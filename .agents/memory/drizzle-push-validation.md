---
name: Drizzle push validation
description: A successful command exit can hide a partially applied development schema.
---

Do not treat a zero exit status from Drizzle Kit push as proof that schema changes were applied.

**Why:** Drizzle Kit printed a PostgreSQL constraint error while exiting successfully and left tables only partially configured. This was especially misleading when adding composite owner foreign keys whose parent unique constraint was not yet established.

**How to apply:** Check the completion log and inspect the expected constraints after schema changes. Parent uniqueness must be established before dependent foreign keys; never proceed with application verification against an incomplete schema.
