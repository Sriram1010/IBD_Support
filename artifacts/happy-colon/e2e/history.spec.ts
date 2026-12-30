/// <reference types="node" />
import { randomUUID, randomBytes } from "node:crypto";
import { createClerkClient } from "@clerk/backend";
import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";

const backend = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
const apiOrigin = process.env.GUIDE_E2E_API_ORIGIN ||
  (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "");
if (!apiOrigin || !/^(localhost|127\.0\.0\.1|.*\.replit\.dev)$/.test(new URL(apiOrigin).hostname)) {
  throw new Error("GUIDE_E2E_API_ORIGIN must be the development API origin.");
}
const api = `${apiOrigin}/api/ai`;

// Real accounts, real Clerk sessions, real API/database/AI. No auth mocks or saved sessions.
async function account() {
  const email = `guide-e2e-${randomUUID()}+clerk_test@example.com`;
  const password = `Guide!${randomBytes(24).toString("hex")}`;
  const user = await backend.users.createUser({
    emailAddress: [email], password, skipPasswordChecks: true,
    privateMetadata: { purpose: "disposable-guide-history-e2e" },
  });
  return { email, password, id: user.id };
}

async function signIn(page: Page, user: Awaited<ReturnType<typeof account>>, inApp = false) {
  if (inApp) await page.getByTestId("assistant-signin-card").click();
  else await page.goto("/sign-in");
  await page.getByTestId("signin-email").fill(user.email);
  await page.getByTestId("signin-password").fill(user.password);
  await page.getByTestId("signin-submit").click();
  // Clerk test emails use the documented development verification code.
  await expect(async () => {
    if (await page.getByTestId("signin-verify").isVisible()) {
      await page.getByPlaceholder("6-digit code").fill("424242");
      await page.getByTestId("signin-verify").click();
    }
    expect(await page.evaluate(() => (window as any).Clerk?.session?.user?.id ?? null)).toBe(user.id);
  }).toPass({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/(?:\?.*)?$/);
}

async function openGuide(page: Page, navigate = true) {
  if (navigate) await page.goto("/");
  const consent = page.getByText("I Understand and Consent", { exact: true });
  await expect(page.getByTestId("assistant-input").or(consent)).toBeVisible();
  if (await consent.isVisible()) await consent.click();
  await expect(page.getByTestId("assistant-input")).toBeVisible();
}

async function ask(page: Page, question: string, consent = false) {
  await page.getByTestId("assistant-input").fill(question);
  const response = page.waitForResponse(r => r.url() === `${api}/meal-assistant` && r.request().method() === "POST", { timeout: 120_000 });
  await page.getByTestId("food-guide-submit").click();
  if (consent) {
    await expect(page.getByTestId("history-consent-accept")).toBeVisible();
    await page.getByTestId("history-consent-accept").click();
  }
  return response;
}

// Run fetch in the signed-in browser; tokens stay in that browser, never in logs/files.
async function request(page: Page, path: string, method = "GET") {
  return page.evaluate(async ({ url, method }) => {
    const auth = (window as any).Clerk;
    const token = await auth.session.getToken();
    const res = await fetch(url, { method, headers: { Authorization: `Bearer ${token}` } });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  }, { url: `${api}${path}`, method });
}

async function watchForLeaks(page: Page, secrets: string[], owner: string) {
  const leaks: string[] = [];
  await page.exposeFunction("__reportGuideLeak", (secret: string) => leaks.push(secret));
  const install = ({ secrets, owner }: { secrets: string[]; owner: string }) => {
    const check = () => {
      // A may see A's content; once A is no longer active, nothing may display it.
      if ((window as any).Clerk?.user?.id === owner) return;
      const text = document.body?.innerText || "";
      for (const secret of secrets) if (secret && text.includes(secret)) void (window as any).__reportGuideLeak(secret);
    };
    new MutationObserver(check).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    // Include rendered frames even when auth changed without a DOM mutation.
    const frame = () => { check(); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  };
  await page.addInitScript(install, { secrets, owner });
  await page.evaluate(install, { secrets, owner });
  return leaks; // Kept in the runner, so navigation cannot erase earlier failures.
}

async function cleanup(page: Page, users: Awaited<ReturnType<typeof account>>[]) {
  const failures: unknown[] = [];
  for (const user of users) {
    try {
      const current = await page.evaluate(() => (window as any).Clerk?.user?.id);
      if (current !== user.id) {
        if (current) await clerk.signOut({ page });
        await signIn(page, user);
      }
      // The account is disposable; remove all of its test threads using its real session.
      for (;;) {
        const list = await request(page, "/conversations");
        expect(list.status).toBe(200);
        if (!list.body.conversations.length) break;
        for (const conversation of list.body.conversations) {
          expect((await request(page, `/conversations/${conversation.id}`, "DELETE")).status).toBe(204);
        }
      }
    } catch (error) {
      failures.push(error);
    } finally {
      try { await backend.users.deleteUser(user.id); }
      catch (error) { failures.push(error); }
    }
  }
  if (failures.length) throw new AggregateError(failures, "Development test cleanup failed");
}

test("A can reopen and continue; B cannot see A history or deep links; deletion is permanent", async ({ page }) => {
  const users: Awaited<ReturnType<typeof account>>[] = [];
  try {
    users.push(await account());
    users.push(await account());
    const [a, b] = users;
    await setupClerkTestingToken({ page });
    await signIn(page, a);
    await openGuide(page);
    const question = `Give one gentle rice lunch idea. Private marker ${randomUUID()}`;
    const firstResponse = await ask(page, question, true);
    expect(firstResponse.status()).toBe(200);
    const first = await firstResponse.json();
    const id = first.conversationId;
    expect(id).toBeTruthy();
    await expect(page.getByText(first.headline, { exact: true })).toBeVisible();
    await page.getByTestId("assistant-history").click();
    await expect(page.getByTestId(`history-open-${id}`)).toBeVisible();
    await page.getByTestId(`history-open-${id}`).click();
    await expect(page.getByTestId(`thread-message-${first.userMessageId}`)).toContainText(question);
    const followup = await ask(page, "Can I use carrots with that?");
    expect(followup.status()).toBe(200);
    expect((await followup.json()).conversationId).toBe(id);
    const thread = await request(page, `/conversations/${id}`);
    expect(thread.body.messages).toHaveLength(4);
    await page.reload();
    // Reload plus a deep link verifies persistence independently of the query cache.
    await page.goto(`/ai-meals?conversationId=${id}`);
    await expect(page.getByTestId(`thread-message-${first.userMessageId}`)).toContainText(question);
    await page.evaluate(() => { (window as any).__guideRuntime = "same-runtime"; });
    const leaks = await watchForLeaks(page, [question, first.headline], a.id);
    // Supported SDK callback avoids a browser redirect, modelling the native app's
    // long-lived runtime while still revoking the real Clerk session.
    await page.evaluate(async () => { await (window as any).Clerk.signOut(() => {}); });
    expect(await page.evaluate(() => (window as any).__guideRuntime)).toBe("same-runtime");
    await expect(page.getByTestId(`thread-message-${first.userMessageId}`)).not.toBeVisible();
    await signIn(page, b, true); // In-app navigation: preserve the live query cache between owners.
    await openGuide(page, false);
    expect(await page.evaluate(() => (window as any).__guideRuntime)).toBe("same-runtime");
    await page.getByTestId("assistant-history").click();
    await expect(page.getByText("No conversations yet")).toBeVisible();
    expect(leaks).toEqual([]);
    expect((await request(page, "/conversations")).body.conversations).toEqual([]);
    expect((await request(page, `/conversations/${id}`)).status).toBe(404);
    expect((await request(page, `/conversations/${id}`, "DELETE")).status).toBe(404);
    await page.goto(`/ai-meals?conversationId=${id}`);
    await expect(page.getByText("Could not load this conversation.")).toBeVisible();
    expect(leaks).toEqual([]);
    await expect(page.getByText(question, { exact: true })).not.toBeVisible();
    await clerk.signOut({ page });
    await signIn(page, a);
    await openGuide(page);
    await page.getByTestId("assistant-history").click();
    await page.getByTestId(`history-open-${id}`).click();
    await expect(page.getByTestId(`thread-message-${first.userMessageId}`)).toContainText(question);
    await page.getByTestId("assistant-history").click();
    await page.getByTestId(`history-actions-${id}`).click();
    page.once("dialog", dialog => dialog.accept());
    await page.getByTestId(`history-delete-${id}`).click();
    await expect(page.getByTestId(`history-open-${id}`)).not.toBeVisible();
    expect((await request(page, `/conversations/${id}`)).status).toBe(404);
    await page.reload();
    await expect(page.getByTestId(`history-open-${id}`)).not.toBeVisible();
    await page.goto(`/ai-meals?conversationId=${id}`);
    await expect(page.getByText("Could not load this conversation.")).toBeVisible();
  } finally {
    // Remove only accounts created by this run; never enumerate/delete real users.
    await cleanup(page, users);
  }
});

test("a failed response can be retried without duplicate questions or answers", async ({ page }) => {
  const user = await account();
  try {
    await setupClerkTestingToken({ page });
    await signIn(page, user);
    await openGuide(page);
    const bodies: any[] = [];
    let result: any;
    await page.route(`${api}/meal-assistant`, async route => {
      bodies.push(route.request().postDataJSON());
      if (bodies.length === 1) {
        // Real server commits the turn; simulate losing only its response in transit.
        const response = await route.fetch({ timeout: 120_000 });
        expect(response.status()).toBe(200);
        result = await response.json();
        await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({
          error: "Test transport interruption; retry your saved question.",
          conversationId: result.conversationId, userMessageId: result.userMessageId,
        }) });
      } else await route.continue();
    });
    const question = `Suggest one simple oat breakfast. ${randomUUID()}`;
    expect((await ask(page, question, true)).status()).toBe(503);
    await expect(page.getByTestId("assistant-input")).toHaveValue(question);
    const retried = await ask(page, question);
    expect(retried.status()).toBe(200);
    const answer = await retried.json();
    expect(answer.conversationId).toBe(result.conversationId);
    expect(answer.userMessageId).toBe(result.userMessageId);
    expect(answer.assistantMessageId).toBe(result.assistantMessageId);
    expect(bodies[1].clientRequestId).toBe(bodies[0].clientRequestId);
    const saved = await request(page, `/conversations/${result.conversationId}`);
    expect(saved.body.messages).toHaveLength(2);
    expect(saved.body.messages.map((m: any) => m.role).sort()).toEqual(["ASSISTANT", "USER"]);
    await page.goto(`/ai-meals?conversationId=${result.conversationId}`);
    await expect(page.getByTestId(`thread-message-${result.userMessageId}`)).toContainText(question);
    expect((await request(page, `/conversations/${result.conversationId}`, "DELETE")).status).toBe(204);
  } finally {
    await cleanup(page, [user]);
  }
});
