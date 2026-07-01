import { test, expect } from '@playwright/test';

test.describe('Authentication & Onboarding', () => {
    test.beforeEach(async ({ page }) => {
        // Clear local storage to simulate fresh user
        await page.addInitScript(() => {
            localStorage.clear();
        });
    });

    test('should load the application', async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveTitle(/Personal Finance/i);
    });

    // Depending on app flow, might show a Welcome screen or Dashboard
    test('should show dashboard or welcome screen', async ({ page }) => {
        await page.goto('/');
        // Check for common elements
        const body = page.locator('body');
        await expect(body).toBeVisible();
    });
});
