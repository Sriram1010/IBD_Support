import { test } from "@playwright/test";
import { clerkSetup } from "@clerk/testing/playwright";

test("obtain Clerk development testing token", async () => {
  await clerkSetup();
});
