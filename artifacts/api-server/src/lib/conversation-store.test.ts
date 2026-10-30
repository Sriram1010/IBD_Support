import { after, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { pool } from "@workspace/db";
import app from "../app";
import { archiveConversation, beginQuestion, completeQuestion, conversationContext, deleteConversation, failQuestion, getConversation, HistoryError, listConversations } from "./conversation-store";

const owners = [`history-test-${randomUUID()}`, `history-test-${randomUUID()}`];
const options = { prompt: "A gentle carrot and rice lunch", mode: "suggestions", mealType: "lunch" };
const answer = { headline: "Rice and carrots", overview: "A sample answer for a storage test.", disclaimer: "Not medical advice.", suggestions: [] };
after(async () => {
  await pool.query("DELETE FROM ai_conversations WHERE user_id=ANY($1)", [owners]);
  await pool.end();
});
const missing = (e: unknown) => e instanceof HistoryError && e.status === 404;

test("conversation lifecycle, isolation, context, idempotency and deletion", async (t) => {
  const requestId = randomUUID();
  const turn = await beginQuestion(owners[0], requestId, undefined, options);
  await t.test("question saved before a model answer, with no image data", async () => {
    const thread = await getConversation(owners[0], turn.conversationId);
    assert.equal(thread.messages.length, 1);
    assert.equal(thread.messages[0].status, "PENDING");
    assert.equal(thread.messages[0].role, "USER");
    assert.equal(thread.messages[0].clientRequestId, requestId);
    assert.equal(JSON.stringify(thread).includes("imageBase64"), false);
  });
  await t.test("pending duplicate is rejected rather than inserted again", async () => {
    await assert.rejects(beginQuestion(owners[0], requestId, turn.conversationId, options), (e: unknown) => e instanceof HistoryError && e.status === 409);
    assert.equal((await getConversation(owners[0], turn.conversationId)).messages.length, 1);
  });
  await t.test("failed question survives and reuses the original message on retry", async () => {
    await failQuestion(owners[0], turn, "Provider unavailable");
    const failed = await getConversation(owners[0], turn.conversationId);
    assert.equal(failed.messages[0].status, "FAILED");
    const retry = await beginQuestion(owners[0], requestId, turn.conversationId, options);
    assert.equal(retry.userMessageId, turn.userMessageId);
  });
  const result = await completeQuestion(owners[0], turn, answer, "storage-test");
  await t.test("answer is a separate record; completed retry is idempotent", async () => {
    const cached = await beginQuestion(owners[0], requestId, undefined, options);
    assert.equal(cached.cachedResult?.assistantMessageId, result.assistantMessageId);
    await completeQuestion(owners[0], turn, answer, "storage-test");
    const thread = await getConversation(owners[0], turn.conversationId);
    assert.deepEqual(thread.messages.map((m) => [m.role, m.sequence]), [["USER", 1], ["ASSISTANT", 2]]);
    assert.equal(thread.messages[1].modelName, "storage-test");
    assert.deepEqual(thread.messages[1].metadata.result, answer);
  });
  await t.test("other users cannot read, continue, archive, delete or complete this conversation", async () => {
    assert.deepEqual((await listConversations(owners[1], 20)).conversations, []);
    await assert.rejects(getConversation(owners[1], turn.conversationId), missing);
    await assert.rejects(beginQuestion(owners[1], randomUUID(), turn.conversationId, options), missing);
    await assert.rejects(archiveConversation(owners[1], turn.conversationId, "ARCHIVED"), missing);
    await assert.rejects(deleteConversation(owners[1], turn.conversationId), missing);
    await assert.rejects(completeQuestion(owners[1], turn, answer, "storage-test"), missing);
    await assert.rejects(pool.query(`INSERT INTO ai_conversation_messages(conversation_id,user_id,message_role,message_content,message_sequence) VALUES($1,$2,'USER','blocked',99)`, [turn.conversationId, owners[1]]), (e: unknown) => typeof e === "object" && e !== null && Reflect.get(e, "code") === "23503");
  });
  await t.test("summaries are linked to the last answer and relevant context stays owner-scoped", async () => {
    const summary = await pool.query("SELECT last_message_id,summary_text FROM ai_conversation_summaries WHERE conversation_id=$1", [turn.conversationId]);
    assert.equal(summary.rows[0].last_message_id, result.assistantMessageId);
    assert.match(summary.rows[0].summary_text, /carrot/i);
    const other = await beginQuestion(owners[1], randomUUID(), undefined, { ...options, prompt: "Secret spinach question" });
    await completeQuestion(owners[1], other, { ...answer, headline: "Secret spinach answer" }, "storage-test");
    const fresh = await beginQuestion(owners[0], randomUUID(), undefined, { ...options, prompt: "Another carrot question" });
    const context = await conversationContext(owners[0], fresh.conversationId, "carrot");
    assert.equal(context.relevantPreviousConversations.length, 1);
    assert.equal(JSON.stringify(context).includes("Secret"), false);
    const ownThread = await conversationContext(owners[0], turn.conversationId, "rice");
    assert.equal(ownThread.messages.length, 2);
  });
  await t.test("archive, restore and continuing an archived conversation", async () => {
    assert.equal((await archiveConversation(owners[0], turn.conversationId, "ARCHIVED")).conversation.status, "ARCHIVED");
    assert.equal((await archiveConversation(owners[0], turn.conversationId, "ACTIVE")).conversation.status, "ACTIVE");
    await archiveConversation(owners[0], turn.conversationId, "ARCHIVED");
    const next = await beginQuestion(owners[0], randomUUID(), turn.conversationId, { ...options, prompt: "Can I make this for dinner?" });
    await completeQuestion(owners[0], next, answer, "storage-test");
    assert.equal((await getConversation(owners[0], turn.conversationId)).conversation.status, "ACTIVE");
  });
  await t.test("message and history cursor pagination retains every record", async () => {
    const recent = await getConversation(owners[0], turn.conversationId, 2);
    assert.deepEqual(recent.messages.map((m) => m.sequence), [3, 4]);
    const earlier = await getConversation(owners[0], turn.conversationId, 2, recent.nextBeforeSequence!);
    assert.deepEqual(earlier.messages.map((m) => m.sequence), [1, 2]);
    const first = await listConversations(owners[0], 1);
    assert.ok(first.nextCursor);
    const second = await listConversations(owners[0], 1, first.nextCursor);
    assert.equal(second.conversations.length, 1);
    assert.notEqual(first.conversations[0].id, second.conversations[0].id);
    assert.equal(second.nextCursor, null);
  });
  await t.test("hard delete cascades to messages and summaries, not another user", async () => {
    await deleteConversation(owners[0], turn.conversationId);
    await assert.rejects(getConversation(owners[0], turn.conversationId), missing);
    const rows = await pool.query("SELECT (SELECT count(*) FROM ai_conversation_messages WHERE conversation_id=$1)::int AS messages,(SELECT count(*) FROM ai_conversation_summaries WHERE conversation_id=$1)::int AS summaries", [turn.conversationId]);
    assert.deepEqual(rows.rows[0], { messages: 0, summaries: 0 });
    assert.equal((await listConversations(owners[1], 20)).conversations.length, 1);
  });
});

test("HTTP endpoints reject anonymous and forged authentication", async () => {
  const server = app.listen(0);
  await once(server, "listening");
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}/api`;
    for (const [method, path] of [["GET", "/ai/conversations"], ["GET", `/ai/conversations/${randomUUID()}`], ["POST", "/ai/meal-assistant"], ["DELETE", `/ai/conversations/${randomUUID()}`]]) {
      const response = await fetch(base + path, { method });
      assert.equal(response.status, 401);
    }
    const forged = await fetch(`${base}/ai/conversations`, { headers: { Authorization: "Bearer not-a-valid-token" } });
    assert.ok([401, 403].includes(forged.status));
  } finally { await new Promise<void>((resolve) => server.close(() => resolve())); }
});
