---
name: Expo React catalog alignment
description: Workspace dependency alignment during Expo SDK upgrades.
---

Keep the workspace React and React DOM catalog versions aligned with the Expo mobile artifact's SDK-required React version, even when the mobile app declares its own exact versions.

**Why:** An SDK upgrade changed React in the mobile package, but a shared workspace dependency still resolved its peer against the older catalog React. Expo Doctor reported duplicate native React installations until the catalog was aligned.

**How to apply:** After future Expo upgrades, run Expo Doctor and check its duplicate-native-dependency result; update the workspace catalog and lockfile together if peer resolution still retains the prior React version.

Run installation from the workspace root after alignment so shared-package peer links refresh before checking for duplicates.

React typings must also be resolvable from the workspace root in this isolated pnpm layout, not only from the mobile package.

**Why:** Transitive declarations otherwise resolve React without its typings. This produced misleading missing-props JSX errors in SVG/WebView and implicit-any navigation callbacks despite the mobile package having the correct local typings.

**How to apply:** Keep root React type dependencies on the same catalog as the mobile app. Fix declaration resolution rather than adding casts or disabling checks.