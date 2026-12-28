import { expect, test } from '@playwright/test';

test.describe('AT-08 / AT-11: Settings persistence and keyboard-only flow', () => {
  test('persists light theme preference across reload and supports keyboard shortcuts', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Tools' }).click();
    await page.getByRole('menuitem', { name: /Settings/i }).click();
    await page.getByLabel('Interface Theme').selectOption('light');
    await page.getByRole('button', { name: 'Save Settings' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Keyboard-only tool navigation
    await page.keyboard.press('e');
    await expect(page.getByRole('button', { name: 'Eraser (E)' })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('b');
    await expect(page.getByRole('button', { name: 'Brush (B)' })).toHaveAttribute('aria-pressed', 'true');
  });
});
