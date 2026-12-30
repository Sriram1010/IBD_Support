# Authenticated Guide history regressions

These Playwright tests drive the **Expo web app**, its custom sign-in form, a real
Clerk development instance, the real Guide API/database and Gemini. They are not
native iOS/Android device tests.

## Prerequisites

- Install the workspace dependencies with `pnpm install`.
- Run the existing `artifacts/happy-colon: expo` and
  `artifacts/api-server: API Server` workflows. Open Expo's **web** preview once
  if Metro has not yet built it.
- Use only the development database, with the existing conversation schema
  applied, and the development Clerk instance that the app/API already share.
  `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` must be present in the runner's
  secure environment. The suite refuses `pk_live_`/`sk_live_` keys.
- Clerk must allow email/password sign-in and creating users through its Backend
  API. The suite creates unique, disposable `+clerk_test` email accounts, generates
  their passwords in memory, and completes any client-trust verification with
  Clerk's documented test code `424242`. No personal accounts or supplied account
  passwords are needed.
- The API needs its normal Gemini integration and working network access.
  Successful questions make real model calls and can incur development usage.
  Model failures fail the suite; there is no fabricated successful AI response.
- A compatible Chromium browser is required. On a conventional Linux/macOS runner,
  install it with `pnpm --filter @workspace/happy-colon exec playwright install chromium`
  (supply Playwright's OS dependencies through your runner's normal setup).
  On Replit/Nix, use the Nix `chromium` package in `.replit`; the downloaded
  Playwright binary alone lacks the necessary shared libraries.

## Run

In this Replit workspace, the development origins are inferred from the existing
runtime configuration:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="$(command -v chromium)" \
  pnpm --filter @workspace/happy-colon run test:history:e2e
pnpm --filter @workspace/api-server test
pnpm --filter @workspace/happy-colon run typecheck
```

On another development runner, set `GUIDE_E2E_BASE_URL` to Expo's web origin and
`GUIDE_E2E_API_ORIGIN` to the API origin (without `/api`). Both must use localhost,
127.0.0.1 or a `.replit.dev` host. Never use a published app or production database.
For a standard Playwright-installed browser, omit
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

For one scenario:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="$(command -v chromium)" \
  pnpm --filter @workspace/happy-colon exec playwright test \
  --config e2e/playwright.config.ts --grep 'A can reopen'
```

## What is checked

1. Supported `@clerk/testing/playwright` project setup obtains a **testing token**.
   It disables Clerk bot-detection obstacles, **not authentication**. The actual
   app form signs in with Clerk; no API auth middleware or ownership check is
   bypassed. Sign-out uses Clerk's supported helper/SDK; the observed account
   switch uses the SDK's after-sign-out callback to avoid a full browser redirect
   and exercise the same long-lived-runtime boundary as the native app.
2. A accepts Gemini and cloud-history consent through the UI, asks a question,
   sees its answer, reopens it from History, continues the same conversation ID,
   and reloads/reopens a deep link to verify durable storage.
3. A signs out and B signs in **without reloading the JavaScript runtime**. B's
   history is empty. Authenticated direct reads and deletes of A's ID return 404;
   opening A's deep link shows an error and no A content. A DOM mutation observer
   plus rendered-frame checks run across sign-out/sign-in and navigation, with
   failures retained in the test runner so reloads cannot erase evidence.
4. A returns, permanently deletes the conversation through History, and cannot
   retrieve it after a reload or via its old deep link.
5. The failure scenario sends a real question to the API, lets its real answer
   commit, then replaces **only the browser-facing response** with a synthetic
   503 transport failure. Retrying through the composer must reuse the original
   request ID, conversation ID and both message IDs. The real thread must have
   exactly one question and one answer. This models an ambiguous failed send
   without introducing a server fault-injection switch or mocking Clerk.
   The existing API/database suite separately checks a genuinely persisted
   `FAILED` question returning to `PENDING` and completing without duplicates,
   pagination, owner isolation, and cascading removal of messages and summaries.

## Safety, cleanup and failures

Each test creates its own accounts. In `finally`, it signs in as each account if
necessary, deletes that account's conversations through authenticated endpoints,
and removes only that run's Clerk users. It never enumerates or deletes real
accounts. Do not forcibly terminate a run during cleanup: a killed process cannot
run `finally`. Interrupted runs may leave synthetic test users/threads, which
must be removed only after confirming they belong to the interrupted run.

Tests run serially with no automatic retries. Reports go under ignored
`generated-artifacts/guide-history-e2e/`. Traces, screenshots, video and stored
browser sessions are disabled to avoid persisting authentication material.
Do not enable verbose Clerk network debugging or upload raw test artifacts to a
public service. Failures may include synthetic test messages/email addresses.
If a test fails, keep the real failure visible: check sign-in configuration,
development API availability, schema and Gemini access rather than substituting
an auth bypass or silently skipping the scenario.

Clerk references:
- https://clerk.com/docs/guides/development/testing/playwright/overview
- https://clerk.com/docs/guides/development/testing/overview
