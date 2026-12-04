import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { dashboardShowsAttempts, signUp } from "../flows";

// Demo mode: the exported site with no backend at all. Every request to the gateway
// is refused and counted, so a test fails if anything still needs the Spring services.
const GATEWAY = "http://localhost:8765/**";
const user = { username: "demo_tester", email: "demo@example.com", password: "anything" };

async function noBackend(page: Page) {
  const calls: string[] = [];
  await page.route(GATEWAY, (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  return calls;
}

async function inDemoMode(page: Page) {
  const calls = await noBackend(page);
  await page.addInitScript(() => localStorage.setItem("qp.dataMode", "demo"));
  return calls;
}

/**
 * Presses "1" on every question of the open quiz and submits. NAT questions ignore
 * the key and stay unanswered, so the "unanswered questions" prompt is accepted.
 */
async function answerOnesAndSubmit(page: Page) {
  const palette = page.getByRole("button", { name: /^Question \d+, / });
  await expect(palette.first()).toBeVisible();
  const count = await palette.count();
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("1");
    if (i < count - 1) await page.keyboard.press("ArrowRight");
  }
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Submit test" }).click();
  await expect(page).toHaveURL(/\/result\/\?attempt=/);
}

test("an unreachable gateway offers the demo, which then works without it", async ({ page }) => {
  await noBackend(page);
  await page.goto("/signin/");
  await page.getByLabel("Username").fill(user.username);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByText("Can't reach the server").first()).toBeVisible();
  await page.getByRole("button", { name: "Try the demo", exact: true }).click();
  await expect(page).toHaveURL(/\/signin\/$/);
  await expect(page.getByText("Demo mode.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Demo" })).toBeVisible();
});

test("demo: catalogue, seeded history, play, review and dashboard", async ({ page }) => {
  const calls = await inDemoMode(page);
  await signUp(page, user);

  await page.goto("/quizzes/");
  for (const title of ["Demo: Every question type", "Demo: Timed maths, negative marking", "Demo: Programming"])
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

  // A new demo account starts with nine past attempts
  await dashboardShowsAttempts(page, 9);
  await page.goto("/quizzes/");
  await page.getByRole("heading", { name: "Demo: Every question type" }).click();
  await answerOnesAndSubmit(page);
  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  await expect(page.getByText("Explanation").first()).toBeVisible();
  await dashboardShowsAttempts(page, 10);
  expect(calls).toEqual([]);
});

test("demo: answers are scored like the backend, negative marking included", async ({ page }) => {
  const calls = await inDemoMode(page);
  await signUp(page, user);
  await page.goto("/quizzes/");
  await page.getByRole("heading", { name: "Demo: Timed maths, negative marking" }).click();
  await expect(page.getByRole("timer", { name: "Time left" })).toBeVisible();

  // "1" on every question: the determinant and onto-functions MCQs are right, the limit MCQ is
  // wrong (−1/3), the MSQ is wrong without penalty, and the NAT questions ignore the key (skipped)
  await answerOnesAndSubmit(page);
  // 2 right MCQs − 1 wrong MCQ / 3 = 1.67; the MSQ is wrong but costs nothing
  await expect(page.getByText("1.67", { exact: true })).toBeVisible();
  await expect(page.getByText(/Negative marking: 2 − 1\/3 = 1\.67/)).toBeVisible();
  expect(calls).toEqual([]);
});

test("demo: bookmarks and mistakes feed Revise, which builds a practice quiz", async ({ page }) => {
  const calls = await inDemoMode(page);
  await signUp(page, user);
  await page.goto("/quizzes/");
  await page.getByRole("heading", { name: "Demo: General knowledge" }).click();
  await page.getByRole("button", { name: "Bookmark", exact: true }).click();
  await expect(page.getByRole("button", { name: "Bookmarked", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/revise/");
  await expect(page.getByRole("heading", { name: /Bookmarked \(1\)/ })).toBeVisible();
  const heading = page.getByRole("heading", { name: /Practise my mistakes/ });
  await expect(heading).toHaveText(/\((\d+)\)/);
  const mistakes = Number((await heading.textContent())!.match(/\((\d+)\)/)![1]);
  expect(mistakes).toBeGreaterThan(0); // from the seeded history

  // The mistakes section comes first on the page
  await page.getByRole("button", { name: `Practise ${Math.min(mistakes, 50)}` }).first().click();
  await expect(page).toHaveURL(/\/play\/\?quiz=\d+/);
  await expect(page.getByRole("button", { name: /^Question \d+, / })).toHaveCount(Math.min(mistakes, 50));

  // A practice quiz is personal: the catalogue still lists the four demo quizzes only
  await page.goto("/quizzes/");
  await expect(page.locator('a[href^="/play/?quiz="]')).toHaveCount(4);
  expect(calls).toEqual([]);
});

test("demo: the admin screen edits, imports and deletes questions", async ({ page }) => {
  const calls = await inDemoMode(page);
  await signUp(page, user);
  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page.getByRole("heading", { name: "Question bank" })).toBeVisible();
  await expect(page.getByText("28 questions")).toBeVisible();

  await page.getByRole("button", { name: "Import" }).click();
  await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, "../../demo/sample.csv"));
  await expect(page.getByText("3 questions are ready to import")).toBeVisible();
  await page.getByRole("button", { name: "Import 3" }).click();
  await expect(page.getByText("Imported 3 questions.")).toBeVisible();
  await expect(page.getByText("31 questions")).toBeVisible();

  await page.getByLabel("Search question text").fill("hexagon");
  await expect(page.getByText("1 question ·")).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Hint (optional)").fill("Bees build them.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/Saved question \d+\./)).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("No questions match.")).toBeVisible();
  expect(calls).toEqual([]);
});

test("demo data survives a reload and Reset starts over", async ({ page }) => {
  await inDemoMode(page);
  await signUp(page, user);
  await page.goto("/admin/");
  await page.getByLabel("Search question text").fill("noble gas");
  await expect(page.getByText("1 question ·")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await page.reload();
  await expect(page.getByText("27 questions")).toBeVisible();

  await page.goto("/profile/");
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("button", { name: "Yes, reset" }).click();
  await expect(page).toHaveURL(/\/signin\/$/);
  await signUp(page, user);
  await page.goto("/admin/");
  await expect(page.getByText("28 questions")).toBeVisible();
});
