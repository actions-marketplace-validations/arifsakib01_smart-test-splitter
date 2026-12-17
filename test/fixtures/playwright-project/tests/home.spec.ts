import { test, expect } from "@playwright/test";

test.describe("Home Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("loads successfully", async ({ page }) => {
    await expect(page).toHaveTitle(/Home/);
  });

  test("shows navigation", async ({ page }) => {
    await expect(page.locator("nav")).toBeVisible();
  });

  test("has hero section", async ({ page }) => {
    await expect(page.locator("h1")).toBeVisible();
  });
});

test.describe("Home Page - Interactive", () => {
  test("button click works", async ({ page }) => {
    await page.goto("/");
    await page.click("button");
    await expect(page.locator("#result")).toContainText("Clicked!");
  });

  test("form submission", async ({ page }) => {
    await page.goto("/contact");
    await page.fill('input[name="email"]', "test@example.com");
    await page.fill('textarea[name="message"]', "Hello!");
    await page.click('button[type="submit"]');
    await expect(page.locator(".success")).toBeVisible();
  });
});