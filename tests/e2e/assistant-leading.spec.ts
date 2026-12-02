import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { APP_URL, STUB_URL } from "./ports";

// The assistant leads: a warm opener, progress, answers to tap, a title to accept and "Skip for now" (AI_FEATURES=1, stub backend).
const message = (page: Page) => page.getByLabel("Your message");
const sentMessages = async (request: APIRequestContext) => (await (await request.get(`${STUB_URL}/__assistant-requests`)).json()).requests.map((r: { message: string }) => r.message);

test.beforeEach(async ({ request }) => {
  await request.get(`${STUB_URL}/__reset`);
});

async function start(page: Page, request: APIRequestContext, mode = "ok") {
  await request.get(`${STUB_URL}/__force-session`);
  await request.get(`${STUB_URL}/__assistant-mode?value=${mode}`);
  await page.context().addCookies([{ name: "estate_session", value: "stub-live", url: APP_URL }]);
  await page.goto("/account/listings/new");
  await page.getByRole("radio", { name: "Sale", exact: true }).check();
  await page.getByLabel("Category", { exact: true }).selectOption("house");
  await page.getByRole("button", { name: "Create with AI" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
  await expect(message(page)).toBeVisible();
}

test("it greets warmly, invites everything at once and offers an example", async ({ page, request }) => {
  await start(page, request);
  const greeting = page.getByTestId("chat-greeting");
  await expect(greeting).toContainText("Assalam o Alaikum");
  await expect(greeting).toContainText("Roman Urdu");
  await page.getByTestId("chat-example").click();
  await expect(message(page)).toHaveValue(/3 bedroom flat in Clifton/);
});

test("it shows progress, the answers to tap and a title to accept; a tap is sent as a message", async ({ page, request }) => {
  await start(page, request, "lead");
  await message(page).fill("It is for rent");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("chat-reply")).toBeVisible();
  await expect(page.getByTestId("chat-progress-card")).toContainText("3 of 6 required details ready");
  await expect(page.getByRole("progressbar", { name: "Required details filled in" })).toHaveAttribute("aria-valuenow", "3");
  await expect(page.getByTestId("chat-hint")).toContainText("Pick the closest one.");
  const choices = page.getByTestId("chat-choices");
  await expect(choices.getByRole("button", { name: "semi furnished" })).toBeVisible();
  await choices.getByRole("button", { name: "semi furnished" }).click();
  await expect(page.getByTestId("chat-turn")).toHaveCount(2);
  await choices.getByRole("button", { name: /Use “3 bedroom apartment for rent in Clifton”/ }).click();
  await expect.poll(() => sentMessages(request)).toEqual(["It is for rent", "semi furnished", "Title: 3 bedroom apartment for rent in Clifton"]);
});

test("Skip for now is answered kindly and the next question follows", async ({ page, request }) => {
  await start(page, request, "lead");
  await message(page).fill("Hello");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByTestId("chat-choices").getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByTestId("chat-reply").last()).toContainText("No problem at all");
  await expect(page.getByTestId("chat-next")).toContainText("What price are you asking");
  await expect.poll(() => sentMessages(request)).toContain("Skip for now");
});

test("a busy provider is told kindly and the message is kept to send again", async ({ page, request }) => {
  await start(page, request, "busy");
  await message(page).fill("3 bedroom flat in Clifton");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("chat-problem")).toContainText("a little busy for a moment");
  await expect(message(page)).toHaveValue("3 bedroom flat in Clifton");
});
