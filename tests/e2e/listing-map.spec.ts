import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { STUB_URL } from "./ports";

// The map of a public Listing: the approximate area of its locality and the places found around it.
const LISTING = "/listings/00000000-0000-4000-b000-000000000001";
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test.beforeEach(async ({ page, request }) => {
  await request.get(`${STUB_URL}/__reset`);
  // no real map tiles in tests: every tile is one grey pixel
  await page.route("https://tile.openstreetmap.org/**", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }));
});

test("a listing shows its area on a map, with the places found around it and where they come from @smoke", async ({ page }) => {
  await page.goto(LISTING);
  const map = page.getByTestId("listing-map");
  await expect(map.getByRole("heading", { name: "Location" })).toBeVisible();
  await expect(map).toContainText("The circle shows the approximate area, not the exact address.");
  await expect(map.locator(".leaflet-container")).toBeVisible();
  await expect(map.locator(".leaflet-overlay-pane path").first()).toBeAttached(); // the circle and the places
  await expect(map.getByRole("link", { name: "OpenStreetMap" })).toBeVisible(); // the attribution the data's licence asks for
  const places = page.getByTestId("nearby-places");
  await expect(places).toContainText("Nearby places found on the map");
  await expect(places).toContainText("Mosques");
  await expect(places).toContainText("may be incomplete");
  // the exact place is never on the page
  await expect(page.locator("body")).not.toContainText("Cedar Lane");
});

test("the map page has no accessibility violations, on a desktop and a phone", async ({ page }) => {
  for (const size of [{ width: 1280, height: 900 }, { width: 375, height: 800 }]) {
    await page.setViewportSize(size);
    await page.goto(LISTING);
    await expect(page.getByTestId("listing-map").locator(".leaflet-container")).toBeVisible();
    expect((await new AxeBuilder({ page }).include("[data-testid=listing-map]").analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  }
});
