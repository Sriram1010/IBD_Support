import { pool, type PoolClient } from "@workspace/db";

export class HistoryError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
interface ConversationRow {
  conversation_id: string; user_id: string; conversation_title: string;
  status: "ACTIVE" | "ARCHIVED" | "DELETED"; created_at: Date; updated_at: Date; cursor_updated_at?: string;
}
interface MessageRow {
  message_id: string; conversation_id: string; user_id: string;
  message_role: "USER" | "ASSISTANT"; message_content: string; message_sequence: number;
  response_status: "PENDING" | "COMPLETED" | "FAILED"; client_request_id: string | null;
  created_at: Date; model_name: string | null; error_code: string | null;
  metadata: Record<string, unknown>;
}
type Client = PoolClient;
export interface QuestionOptions {
  prompt: string; mode: string; mealType: string; preferences?: string; gutState?: string; gutStateOther?: string; mealTypeOther?: string; imageBase64?: string;
}
export interface Turn { conversationId: string; userMessageId: string; cachedResult?: Record<string, unknown> }
const conversationJson = (r: ConversationRow) => ({
  id: r.conversation_id, title: r.conversation_title, status: r.status,
  createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString(),
});
const messageJson = (r: MessageRow) => ({
  id: r.message_id, conversationId: r.conversation_id, role: r.message_role,
  content: r.message_content, sequence: r.message_sequence, status: r.response_status,
  clientRequestId: r.client_request_id, createdAt: r.created_at.toISOString(),
  modelName: r.model_name, error: r.error_code, metadata: r.metadata,
});
async function transaction<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try { await c.query("BEGIN"); const result = await fn(c); await c.query("COMMIT"); return result; }
  catch (error) { await c.query("ROLLBACK"); throw error; }
  finally { c.release(); }
}
async function owned(c: Pick<Client, "query">, userId: string, id: string, lock = false) {
  const { rows } = await c.query<ConversationRow>(`SELECT * FROM ai_conversations
    WHERE conversation_id=$1 AND user_id=$2 AND status <> 'DELETED' ${lock ? "FOR UPDATE" : ""}`, [id, userId]);
  if (!rows[0]) throw new HistoryError(404, "Conversation not found.");
  return rows[0];
}
async function nextSequence(c: Client, id: string) {
  const { rows } = await c.query<{ n: number }>("SELECT COALESCE(MAX(message_sequence),0)+1 AS n FROM ai_conversation_messages WHERE conversation_id=$1", [id]);
  return rows[0].n;
}

export async function beginQuestion(userId: string, clientRequestId: string, conversationId: string | undefined, options: QuestionOptions): Promise<Turn> {
  return transaction(async (c) => {
    // Serialize duplicate requests even before the first conversation exists.
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [`${userId}:${clientRequestId}`]);
    const existing = await c.query<MessageRow>("SELECT * FROM ai_conversation_messages WHERE user_id=$1 AND client_request_id=$2", [userId, clientRequestId]);
    const message = existing.rows[0];
    if (message) {
      await owned(c, userId, message.conversation_id, true);
      if (conversationId && conversationId !== message.conversation_id) throw new HistoryError(409, "This request belongs to a different conversation.");
      const request = message.metadata.request as Record<string, unknown> | undefined;
      if (request?.prompt !== options.prompt || request?.mode !== options.mode) throw new HistoryError(409, "Start a new request when changing a question.");
      const answer = await c.query<MessageRow>("SELECT * FROM ai_conversation_messages WHERE user_id=$1 AND reply_to_message_id=$2", [userId, message.message_id]);
      if (answer.rows[0]) return {
        conversationId: message.conversation_id, userMessageId: message.message_id,
        cachedResult: { ...(answer.rows[0].metadata.result as Record<string, unknown>), conversationId: message.conversation_id, userMessageId: message.message_id, assistantMessageId: answer.rows[0].message_id },
      };
      const startedAt = typeof message.metadata.attemptStartedAt === "string" ? Date.parse(message.metadata.attemptStartedAt) : message.created_at.getTime();
      const age = Date.now() - startedAt;
      if (message.response_status === "PENDING" && age < 5 * 60_000) throw new HistoryError(409, "This question is still being answered.");
      await c.query("UPDATE ai_conversation_messages SET response_status='PENDING', error_code=NULL, metadata=jsonb_set(metadata,'{attemptStartedAt}',to_jsonb(now()::text)) WHERE message_id=$1 AND user_id=$2", [message.message_id, userId]);
      await c.query("UPDATE ai_conversations SET status='ACTIVE', updated_at=now() WHERE conversation_id=$1 AND user_id=$2", [message.conversation_id, userId]);
      return { conversationId: message.conversation_id, userMessageId: message.message_id };
    }
    let id = conversationId;
    if (id) await owned(c, userId, id, true);
    else {
      const title = (options.prompt.trim() || "Food photo check").replace(/\s+/g, " ").slice(0, 80);
      const { rows } = await c.query<{ conversation_id: string }>("INSERT INTO ai_conversations(user_id,conversation_title) VALUES($1,$2) RETURNING conversation_id", [userId, title]);
      id = rows[0].conversation_id;
    }
    const metadata = { attemptStartedAt: new Date().toISOString(), request: { prompt: options.prompt, mode: options.mode, mealType: options.mealType, preferences: options.preferences ?? "", gutState: options.gutState ?? "unknown", gutStateOther: options.gutStateOther, mealTypeOther: options.mealTypeOther, imageAttached: !!options.imageBase64 } };
    const { rows } = await c.query<{ message_id: string }>(`INSERT INTO ai_conversation_messages
      (conversation_id,user_id,message_role,message_content,message_sequence,client_request_id,metadata)
      VALUES($1,$2,'USER',$3,$4,$5,$6) RETURNING message_id`, [id, userId, options.prompt.trim() || "Please check this food photo.", await nextSequence(c, id), clientRequestId, JSON.stringify(metadata)]);
    await c.query("UPDATE ai_conversations SET status='ACTIVE',updated_at=now() WHERE conversation_id=$1 AND user_id=$2", [id, userId]);
    return { conversationId: id, userMessageId: rows[0].message_id };
  });
}

function answerText(result: Record<string, unknown>) {
  const paragraphs = [result.headline, result.overview, result.guidanceSummary];
  for (const key of ["considerations", "suggestions", "swaps", "watchFor"]) {
    if (Array.isArray(result[key])) paragraphs.push(...result[key].map((v) => typeof v === "string" ? v : JSON.stringify(v)));
  }
  paragraphs.push(result.disclaimer);
  return paragraphs.filter((v): v is string => typeof v === "string").join("\n\n");
}
export async function completeQuestion(userId: string, turn: Turn, result: Record<string, unknown>, modelName: string) {
  return transaction(async (c) => {
    await owned(c, userId, turn.conversationId, true);
    const prior = await c.query<MessageRow>("SELECT * FROM ai_conversation_messages WHERE user_id=$1 AND reply_to_message_id=$2", [userId, turn.userMessageId]);
    if (prior.rows[0]) return { ...(prior.rows[0].metadata.result as Record<string, unknown>), ...turn, assistantMessageId: prior.rows[0].message_id };
    const question = await c.query("SELECT 1 FROM ai_conversation_messages WHERE message_id=$1 AND conversation_id=$2 AND user_id=$3 AND message_role='USER'", [turn.userMessageId, turn.conversationId, userId]);
    if (!question.rowCount) throw new HistoryError(404, "Question not found.");
    const { rows } = await c.query<{ message_id: string }>(`INSERT INTO ai_conversation_messages
      (conversation_id,user_id,message_role,message_content,message_sequence,response_status,reply_to_message_id,model_name,metadata)
      VALUES($1,$2,'ASSISTANT',$3,$4,'COMPLETED',$5,$6,$7) RETURNING message_id`,
      [turn.conversationId, userId, answerText(result), await nextSequence(c, turn.conversationId), turn.userMessageId, modelName, JSON.stringify({ result })]);
    await c.query("UPDATE ai_conversation_messages SET response_status='COMPLETED',error_code=NULL WHERE message_id=$1 AND user_id=$2", [turn.userMessageId, userId]);
    const recent = await c.query<MessageRow>("SELECT * FROM ai_conversation_messages WHERE conversation_id=$1 AND user_id=$2 AND response_status='COMPLETED' ORDER BY message_sequence DESC LIMIT 20", [turn.conversationId, userId]);
    // Bounded extractive summary: preserve attribution rather than inventing clinical facts.
    const summary = recent.rows.reverse().map((m) => `${m.message_role}: ${m.message_content.slice(0, 600)}`).join("\n").slice(-6000);
    await c.query(`INSERT INTO ai_conversation_summaries(conversation_id,user_id,summary_text,last_message_id)
      VALUES($1,$2,$3,$4) ON CONFLICT(conversation_id) DO UPDATE SET summary_text=EXCLUDED.summary_text,last_message_id=EXCLUDED.last_message_id,updated_at=now()`,
      [turn.conversationId, userId, summary, rows[0].message_id]);
    await c.query("UPDATE ai_conversations SET updated_at=now() WHERE conversation_id=$1 AND user_id=$2", [turn.conversationId, userId]);
    return { ...result, conversationId: turn.conversationId, userMessageId: turn.userMessageId, assistantMessageId: rows[0].message_id };
  });
}
export async function failQuestion(userId: string, turn: Turn, error: string) {
  await pool.query("UPDATE ai_conversation_messages SET response_status='FAILED',error_code=$3 WHERE message_id=$1 AND user_id=$2 AND response_status='PENDING'", [turn.userMessageId, userId, error]);
}
export async function conversationContext(userId: string, id: string, prompt: string) {
  await owned(pool, userId, id);
  const messages = await pool.query<MessageRow>(`SELECT * FROM ai_conversation_messages
    WHERE conversation_id=$1 AND user_id=$2 AND response_status='COMPLETED' ORDER BY message_sequence DESC LIMIT 12`, [id, userId]);
  const summaries = prompt.trim() ? await pool.query<{ summary_text: string; conversation_title: string; updated_at: Date }>(`SELECT s.summary_text,c.conversation_title,s.updated_at
    FROM ai_conversation_summaries s JOIN ai_conversations c USING(conversation_id,user_id)
    WHERE s.user_id=$1 AND s.conversation_id<>$2 AND c.status<>'DELETED'
    AND to_tsvector('english',s.summary_text) @@ plainto_tsquery('english',$3)
    ORDER BY ts_rank(to_tsvector('english',s.summary_text),plainto_tsquery('english',$3)) DESC,s.updated_at DESC LIMIT 3`,
    [userId, id, prompt.slice(0, 400)]) : { rows: [] };
  return {
    messages: messages.rows.reverse().map((m) => ({ role: m.message_role, content: m.message_content.slice(0, 1600), date: m.created_at.toISOString() })),
    relevantPreviousConversations: summaries.rows.map((s) => ({ title: s.conversation_title, summary: s.summary_text.slice(0, 2400), date: s.updated_at.toISOString() })),
  };
}
export async function listConversations(userId: string, limit: number, cursor?: string) {
  let after: { date: string; id: string } | undefined;
  if (cursor) {
    try {
      after = JSON.parse(Buffer.from(cursor, "base64url").toString());
      if (!after || !Number.isFinite(Date.parse(after.date)) || !/^[a-f0-9-]{36}$/i.test(after.id)) throw Error();
    } catch { throw new HistoryError(400, "Invalid history cursor."); }
  }
  const { rows } = await pool.query<ConversationRow>(`SELECT *,updated_at::text AS cursor_updated_at FROM ai_conversations WHERE user_id=$1 AND status<>'DELETED'
    ${after ? "AND (updated_at,conversation_id)<($3::timestamptz,$4::uuid)" : ""}
    ORDER BY updated_at DESC,conversation_id DESC LIMIT $2`, after ? [userId, limit + 1, after.date, after.id] : [userId, limit + 1]);
  const page = rows.slice(0, limit); const last = page.at(-1);
  return { conversations: page.map(conversationJson), nextCursor: rows.length > limit && last ? Buffer.from(JSON.stringify({ date: last.cursor_updated_at, id: last.conversation_id })).toString("base64url") : null };
}
export async function getConversation(userId: string, id: string, limit = 100, before?: number) {
  const c = await owned(pool, userId, id);
  const { rows } = await pool.query<MessageRow>(`SELECT * FROM ai_conversation_messages WHERE conversation_id=$1 AND user_id=$2
    ${before ? "AND message_sequence < $4" : ""} ORDER BY message_sequence DESC LIMIT $3`,
    before ? [id, userId, limit + 1, before] : [id, userId, limit + 1]);
  const page = rows.slice(0, limit).reverse();
  return { conversation: conversationJson(c), messages: page.map(messageJson), nextBeforeSequence: rows.length > limit ? page[0].message_sequence : null };
}
export async function archiveConversation(userId: string, id: string, status: "ACTIVE" | "ARCHIVED") {
  const { rows } = await pool.query<ConversationRow>("UPDATE ai_conversations SET status=$3,updated_at=now() WHERE conversation_id=$1 AND user_id=$2 AND status<>'DELETED' RETURNING *", [id, userId, status]);
  if (!rows[0]) throw new HistoryError(404, "Conversation not found.");
  return { conversation: conversationJson(rows[0]) };
}
export async function deleteConversation(userId: string, id: string) {
  const result = await pool.query("DELETE FROM ai_conversations WHERE conversation_id=$1 AND user_id=$2", [id, userId]);
  if (!result.rowCount) throw new HistoryError(404, "Conversation not found.");
}
