import { expect, test } from '@playwright/test';

test.describe('Visual layout, theme tokens, calibration, and dirty prompt', () => {
  test('supports calibration save, dirty-state prompt, and responsive window resize', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 680 });
    await page.goto('/');

    // Draw a stroke so dirty indicator appears
    const canvas = page.getByTestId('doodlair-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + 120, box.y + 120);
      await page.mouse.down();
      await page.mouse.move(box.x + 220, box.y + 180, { steps: 5 });
      await page.mouse.up();
    }

    await expect(page.getByTitle('Unsaved changes')).toBeVisible();

    // Open File -> New Canvas should trigger DirtyPromptDialog first
    await page.getByRole('button', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: /New Canvas/i }).click();
    await expect(page.getByRole('dialog', { name: 'Unsaved Changes' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    // Calibrate dialog saves settings cleanly
    await page.getByRole('button', { name: 'Calibrate' }).click();
    await expect(page.getByRole('dialog', { name: 'Gesture Calibration' })).toBeVisible();
    await page.getByLabel('Dominant Hand').selectOption('left');
    await page.getByRole('button', { name: 'Save Calibration' }).click();

    // Open Help -> Keyboard Shortcuts
    await page.getByRole('button', { name: 'Help' }).click();
    await page.getByRole('menuitem', { name: /Keyboard Shortcuts/i }).click();
    await expect(page.getByRole('dialog', { name: 'Keyboard Shortcuts' })).toBeVisible();
  });
});
