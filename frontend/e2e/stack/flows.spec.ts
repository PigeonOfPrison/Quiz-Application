import { randomBytes } from "node:crypto";
import { test } from "@playwright/test";
import { dashboardShowsAttempts, playFirstQuiz, signOut, signUp, switchThemes } from "../flows";
import { recordUser } from "./users";

// Full stack: real gateway, services and databases. Needs at least one quiz in the catalogue.
// Each run creates one throwaway e2e_* account; cleanup.teardown.ts deletes it.

test.describe.configure({ mode: "serial" });

const username = `e2e_${randomBytes(4).toString("hex")}`;
const user = { username, email: `${username}@example.com`, password: randomBytes(18).toString("base64url") };

test("sign up, play, submit, review, dashboard", async ({ page }) => {
  recordUser(username);
  await signUp(page, user);
  await playFirstQuiz(page);
  await dashboardShowsAttempts(page, 1);
});

test("theme switching, then sign-out", async ({ page }) => {
  // A fresh browser context: sign in again with the account from the first test
  await page.goto("/signin/");
  await page.getByLabel("Username").fill(user.username);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await page.waitForURL(/\/$/);
  await switchThemes(page);
  await signOut(page);
});
