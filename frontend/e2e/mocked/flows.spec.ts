import { expect, test } from "@playwright/test";
import { dashboardShowsAttempts, playFirstQuiz, signOut, signUp, switchThemes } from "../flows";
import { TIMED_QUIZ, mockGateway } from "./gateway";

// Stubbed gateway: no backend needed. The password only ever reaches the stub.
const user = { username: "e2e_mock", email: "e2e_mock@example.com", password: "stub-only" };

test("sign up, play, submit, review, dashboard", async ({ page }) => {
  await mockGateway(page);
  await signUp(page, user);
  const total = await playFirstQuiz(page);
  // Every answer was option 1, and only question 1's answer is option 1 in the stub
  await expect(page.getByText(`/ ${total}`)).toBeVisible();
  await expect(page.getByText("Correct", { exact: true })).toHaveCount(1);
  await dashboardShowsAttempts(page, 1);
});

test("a timed quiz counts down, submits itself at 0 and is negatively marked", async ({ page }) => {
  await page.clock.install();
  await mockGateway(page);
  await signUp(page, user);
  let dialogs = 0;
  page.on("dialog", (d) => {
    dialogs++;
    void d.dismiss();
  });

  await page.goto(`/play/?quiz=${TIMED_QUIZ.id}`);
  const timer = page.getByRole("timer", { name: "Time left" });
  await expect(timer).toHaveText("01:00");
  await expect(timer).toHaveClass(/text-wrong/); // under 2 minutes left from the start
  await page.keyboard.press("1"); // Q1: option 1 is right
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("1"); // Q2: option 1 is wrong; Q3 left blank
  await expect(page.getByText("2/3 answered")).toBeVisible();

  await page.clock.fastForward("01:01");
  await expect(page).toHaveURL(/\/result\/\?attempt=/);
  expect(dialogs).toBe(0);
  // 1 correct − 1 wrong/3 = 0.67; the skipped question costs nothing
  await expect(page.getByText("0.67", { exact: true })).toBeVisible();
  await expect(page.getByText("1 correct")).toBeVisible();
  await expect(page.getByText("1 skipped", { exact: false })).toBeVisible();
  await expect(page.getByText(/Negative marking: 1 − 1\/3 = 0\.67/)).toBeVisible();

  await page.goto("/dashboard/");
  await expect(page.getByText("0.67/3")).toBeVisible();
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
