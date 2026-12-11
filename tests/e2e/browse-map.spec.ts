import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { STUB_URL } from "./ports";

// The browse page can show its results on a map: one pin per area, with how many listings are in it.
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test.beforeEach(async ({ page, request }) => {
  await request.get(`${STUB_URL}/__reset`);
  await page.route("https://tile.openstreetmap.org/**", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }));
});

test("the results can be shown on a map, with a pin for each area, and switched back to the list @smoke", async ({ page }) => {
  await page.goto("/listings");
  const choice = page.getByTestId("results-view");
  await expect(choice.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("browse-map")).toHaveCount(0);
  await choice.getByRole("button", { name: "Map" }).click();
  const map = page.getByTestId("browse-map");
  await expect(map.locator(".leaflet-container")).toBeVisible();
  await expect(map).toContainText("Each pin is an area");
  await expect(map).toContainText("Exact addresses are never shown");
  const pins = map.locator(".leaflet-marker-icon");
  await expect(pins.first()).toBeVisible();
  await pins.first().click();
  const popup = map.locator(".leaflet-popup-content");
  await expect(popup.getByRole("link").first()).toHaveAttribute("href", /\/listings\/[0-9a-f-]{36}/);
  await expect(page.getByRole("list", { name: "Listings" })).toBeHidden(); // the cards are only hidden, not gone
  await choice.getByRole("button", { name: "List" }).click();
  await expect(page.getByRole("list", { name: "Listings" })).toBeVisible();
  await expect(page.getByTestId("browse-map")).toHaveCount(0);
});

test("the map view has no accessibility violations, on a desktop and a phone", async ({ page }) => {
  for (const size of [{ width: 1280, height: 900 }, { width: 375, height: 800 }]) {
    await page.setViewportSize(size);
    await page.goto("/listings");
    await page.getByTestId("results-view").getByRole("button", { name: "Map" }).click();
    await expect(page.getByTestId("browse-map").locator(".leaflet-container")).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  }
});
