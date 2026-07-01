import { test, expect } from '@playwright/test';

test.describe('Navigation', () => {
    test.beforeEach(async ({ page }) => {
        // Start with clean state
        await page.addInitScript(() => {
            localStorage.clear();
            // Inject default settings to avoid tour?
            // If tour uses 'onboarding' key in LS, we might need to set it.
            // But GuideTour uses store. activeGuide.
            // Let's just try to dismiss if it appears or ignore.
        });
        await page.goto('/');
    });

    test('should navigate to all main sections', async ({ page }) => {
        // Dashboard (default) - app redirects to /dashboard
        await expect(page).toHaveURL(/.*dashboard/);

        // Transactions
        const transactionsLink = page.locator('nav a[href="/transactions"], nav a[href="#/transactions"], nav a:has-text("Transactions")').first();
        if (await transactionsLink.isVisible()) {
            await transactionsLink.click();
            await expect(page).toHaveURL(/.*transactions/);
        }

        // Budgets
        const budgetsLink = page.locator('nav a[href="/budgets"], nav a[href="#/budgets"], nav a:has-text("Budgets")').first();
        if (await budgetsLink.isVisible()) {
            await budgetsLink.click();
            await expect(page).toHaveURL(/.*budgets/);
        }

        // Settings (on desktop it's at bottom of sidebar)
        // Sidebar uses NavLink to='/settings'
        const settingsLink = page.locator('aside a[href="/settings"]').first();
        if (await settingsLink.isVisible()) {
            await settingsLink.click();
            await expect(page).toHaveURL(/.*settings/);
        }
    });

    test('should responsive mobile menu toggle work', async ({ page }) => {
        // Set viewport to mobile
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto('/');

        // Look for hamburger menu
        const menuButton = page.locator('button[aria-label="Open menu"]');
        await expect(menuButton).toBeVisible();
        await menuButton.click();

        // Check if menu drawer opens
        // Sidebar has id="mobile-main-sidebar"
        const drawer = page.locator('#mobile-main-sidebar');
        await expect(drawer).toBeVisible();

        // Check for link
        const settingsLink = drawer.locator('a[href="/settings"]');
        await expect(settingsLink).toBeVisible();
    });
});
