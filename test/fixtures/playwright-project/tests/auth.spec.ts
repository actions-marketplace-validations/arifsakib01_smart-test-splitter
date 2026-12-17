import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test("login with valid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="username"]', "user");
    await page.fill('input[name="password"]', "pass");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/dashboard");
  });

  test("rejects invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="username"]', "wrong");
    await page.fill('input[name="password"]', "wrong");
    await page.click('button[type="submit"]');
    await expect(page.locator(".error")).toContainText("Invalid credentials");
  });

  test("logout works", async ({ page }) => {
    await page.goto("/dashboard");
    await page.click('button:has-text("Logout")');
    await expect(page).toHaveURL("/login");
  });
});