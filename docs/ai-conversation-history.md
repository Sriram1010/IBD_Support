# Private Guide conversation history

Guide questions now require a signed-in account and separate, versioned cloud-history consent. Other Diary features remain public and device-local. Prior Gemini consent alone does not authorize cloud persistence.

## Data model

- `ai_conversations`: account owner, title derived from the first question, status, creation and last-activity timestamps.
- `ai_conversation_messages`: separate USER and ASSISTANT rows, ordered sequence numbers, request idempotency keys, response status/error, model name and whitelisted metadata. Assistant metadata preserves the full structured answer for reopening it and adding meal suggestions to Menu.
- `ai_conversation_summaries`: one bounded extractive rolling summary per conversation, linked to the latest included answer.

Composite foreign keys prevent a message or summary from belonging to a different account than its conversation. Message sequences, request keys and replies have unique constraints. All reads and writes use the verified Clerk account ID, never a caller-supplied owner ID.

## Context and privacy

The model receives up to 12 recent completed messages from the current conversation, plus up to three relevant summaries from the same account, retrieved with PostgreSQL full-text ranking. Each item has a size cap. Summaries are extractive, not clinical diagnoses or a semantic/embedding memory system. Historical text is explicitly treated as untrusted quoted data, not instructions or current symptoms.

Questions, answers and summaries remain until the owner deletes them. Delete is a hard delete cascading to messages and summaries; archiving preserves them and continuing an archived conversation restores it to Active. There is no sharing endpoint.

Raw photos, automatic Diary symptom notes and raw feedback notes are not persisted by this feature. Anything a person types into a Guide question is sent and stored, including notes they deliberately paste there. The consent sheet explains this distinction.

## Reliability

A valid question is committed before generation. Failures and rate-limited attempts are marked FAILED. Retrying with the same request ID reuses the original question; a completed request returns its saved answer without generating another. Interrupted PENDING requests can retry after five minutes. Photos must be reattached because they are not stored. Conversation locking maintains unique chronological sequences.

History and message pages use keyset pagination. Cursors retain PostgreSQL timestamp precision. Responses are private/no-store, and changing accounts clears cached threads and pending UI state.

## Development verification

After changing the OpenAPI contract, run codegen and rebuild workspace declarations before typechecking:

```
pnpm --filter @workspace/api-spec run codegen
pnpm exec tsc -b lib/db lib/api-zod lib/api-client-react
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/happy-colon run typecheck
pnpm --filter @workspace/api-server test
```

Tests use isolated synthetic account IDs in the development database and clean up their rows. They cover ownership isolation, database constraints, failure/retry, idempotency, summaries, pagination, archive/restore, deletion cascades and rejection of anonymous/forged HTTP authentication. They do not establish a successful real Clerk sign-in or a physical-device UI pass.

Apply development schema changes with the existing database tooling. Production schema changes belong to the normal Publish flow, not application startup.
