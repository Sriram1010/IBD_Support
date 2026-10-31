---
name: Clerk E2E runtime boundaries
description: Why account-switch privacy tests must retain the live browser runtime and use a Nix-compatible browser.
---

Account-switch privacy checks must keep the same browser JavaScript runtime through sign-out and the next sign-in, not merely reuse browser storage.

**Why:** Full-page navigation destroys the query cache and can conceal the stale-answer problem the regression is supposed to detect.

**How to apply:** Use in-app sign-in navigation and assert a browser-global runtime marker survives the switch. Keep real Clerk sessions and ownership enforcement; testing tokens only address bot protection.

On Replit/Nix, use the Nix Chromium executable for Playwright.

**Why:** The downloaded Playwright Chromium binary does not have its expected Linux shared libraries in this environment.

**How to apply:** Supply the executable through the documented Playwright browser-path override rather than weakening browser security or changing authentication.
