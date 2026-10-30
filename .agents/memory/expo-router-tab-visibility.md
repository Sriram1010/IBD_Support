---
name: Expo Router tab visibility
description: Preserve secondary destinations when SDK 58 changes hidden-tab navigation behavior.
---

Do not use navigation-level hidden settings for secondary screens that must remain accessible from More or shortcuts.

**Why:** In Expo Router SDK 58, the JavaScript Tabs `href: null` shortcut becomes `hidden: true`, and focusing that destination redirects to a visible tab. Calendar links silently returned to Guide with no runtime error.

**How to apply:** Hide only the tab-bar item for destinations that must remain navigable. Reserve hidden/redirect behavior for destinations intended to be inaccessible. Test both in-app navigation and cold/deep links when upgrading Router.
