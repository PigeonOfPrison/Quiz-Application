import { expect, test } from "@playwright/test";
import { dashboardShowsAttempts, playFirstQuiz, signOut, signUp, switchThemes } from "../flows";
import { mockGateway } from "./gateway";

// Stubbed gateway: no backend needed. The password only ever reaches the stub.
const user = { username: "e2e_mock", email: "e2e_mock@example.com", password: "stub-only" };

test("sign up, play, submit, review, dashboard", async ({ page }) => {
  await mockGateway(page);
  await signUp(page, user);
  const total = await playFirstQuiz(page);
  // Every answer was option 1, and only question 1's answer is option 1 in the stub
  await expect(page.getByText(`/ ${total}`)).toBeVisible();
  await expect(page.getByText("Correct")).toHaveCount(1);
  await dashboardShowsAttempts(page, 1);
});

test("theme switching is applied, survives a reload and is saved to the profile", async ({ page }) => {
  const gateway = await mockGateway(page);
  await signUp(page, user);
  await switchThemes(page);
  await expect.poll(() => gateway.profileTheme, { timeout: 5000 }).toBe("exam-hall");
});

test("sign-out lands on a plain /signin/", async ({ page }) => {
  await mockGateway(page);
  await signUp(page, user);
  await signOut(page);
});
