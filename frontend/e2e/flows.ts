import { expect, type Page } from "@playwright/test";

// User flows shared by the mocked and the full-stack suites.

export async function signUp(page: Page, user: { username: string; email: string; password: string }) {
  await page.goto("/signin/");
  await page.getByRole("button", { name: "Create one" }).click();
  await page.getByLabel("Username").fill(user.username);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: "Your profile" })).toBeVisible();
}

/** Opens the first quiz in the catalogue, answers every question with "1", submits. */
export async function playFirstQuiz(page: Page) {
  await page.goto("/quizzes/");
  await page.locator('a[href^="/play/?quiz="]').first().click();
  await expect(page).toHaveURL(/\/play\/\?quiz=\d+/);

  const palette = page.getByRole("button", { name: /^Question \d+, / });
  await expect(palette.first()).toBeVisible();
  const count = await palette.count();
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("1");
    if (i < count - 1) await page.keyboard.press("ArrowRight");
  }
  await expect(page.getByText(`${count}/${count} answered`)).toBeVisible();
  await page.getByRole("button", { name: "Submit test" }).click();

  await expect(page).toHaveURL(/\/result\/\?attempt=/);
  await expect(page.getByRole("heading", { name: "Result" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  return count;
}

export async function dashboardShowsAttempts(page: Page, attempts: number) {
  await page.goto("/dashboard/");
  const tile = page.locator("section").filter({ hasText: "Quizzes taken" });
  await expect(tile).toContainText(String(attempts));
}

export async function switchThemes(page: Page) {
  const html = page.locator("html");
  await page.getByRole("button", { name: "Theme", exact: true }).click();
  await page.getByRole("option", { name: /^Nord theme/ }).click();
  await expect(html).toHaveAttribute("data-theme", "nord");
  // Nord is dark, so the toggle offers light and goes to the last light theme (Exam Hall by default)
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "exam-hall");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "exam-hall");
}

export async function signOut(page: Page) {
  await page.goto("/profile/");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin\/$/);
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
}
