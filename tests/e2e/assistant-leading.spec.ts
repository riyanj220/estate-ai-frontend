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

async function say(page: Page, text: string) {
  await message(page).fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("chat-reply")).toHaveCount(1);
}

test("after the essentials it asks what makes the listing stand out: pick several, then add them", async ({ page, request }) => {
  await start(page, request, "stand_out");
  await say(page, "Here is everything");
  const next = page.getByTestId("chat-next");
  await expect(next).toContainText("A few quick taps will help it stand out");
  await expect(page.getByTestId("chat-strength")).toContainText("55% complete");
  const mosque = next.getByRole("button", { name: "Mosque" });
  await mosque.click();
  await expect(mosque).toHaveAttribute("aria-pressed", "true");
  await next.getByRole("button", { name: "Park" }).click();
  await expect(next.getByRole("button", { name: "I’m done" })).toBeVisible();
  await next.getByRole("button", { name: "Add these 2" }).click();
  await expect.poll(() => sentMessages(request)).toContain("Amenities: Mosque, Park");
});

test("photos are added inside the chat, and then the review is offered", async ({ page, request }) => {
  await start(page, request, "photos");
  await say(page, "Here is everything");
  await expect(page.getByTestId("chat-next")).toContainText("Now add some photos");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.getByTestId("chat-next").getByLabel("Choose photos").setInputFiles({ name: "front.png", mimeType: "image/png", buffer: png });
  await expect(page.getByTestId("chat-next")).toContainText("you are all set");
  await expect(page.getByRole("link", { name: "Review your listing" })).toBeVisible();
});

test("photos and amenities can be added at any point, without waiting for their question", async ({ page, request }) => {
  await start(page, request);
  const amenities = page.getByTestId("extras-amenities");
  const park = amenities.getByRole("button", { name: /Park$/ });
  await expect(park).toHaveAttribute("aria-pressed", "false"); // nothing is ticked for the seller
  await park.click();
  await expect(park).toHaveAttribute("aria-pressed", "true");
  await park.click();
  await expect(park).toHaveAttribute("aria-pressed", "false");
  await amenities.getByRole("button", { name: "Show all amenities" }).click();
  await expect(amenities.getByRole("button", { name: "Show fewer" })).toBeVisible();

  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.getByLabel("Add photos to your listing").setInputFiles({ name: "front.png", mimeType: "image/png", buffer: png });
  await expect(page.getByTestId("extras-photos")).toContainText("1 photo added.");
});
