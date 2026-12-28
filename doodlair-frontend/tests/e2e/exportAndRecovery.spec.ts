import fs from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.describe('AT-05 / AT-06: PNG export integrity and autosave recovery', () => {
  test('exports a valid PNG file and restores autosaved draft after reload', async ({ page }) => {
    await page.goto('/');

    const canvas = page.getByTestId('doodlair-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;

    await page.mouse.move(box.x + 180, box.y + 180);
    await page.mouse.down();
    await page.mouse.move(box.x + 360, box.y + 260, { steps: 6 });
    await page.mouse.up();

    // Trigger PNG Export and verify downloaded PNG signature
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export PNG' }).first().click();
    await page
      .getByRole('dialog', { name: 'Export PNG' })
      .getByRole('button', { name: 'Export PNG', exact: true })
      .click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    if (downloadPath) {
      const bytes = await fs.readFile(downloadPath);
      expect(Array.from(bytes.slice(0, 4))).toEqual([137, 80, 78, 71]);
    }

    // Trigger autosave draft and reload page to test recovery dialog
    await page.evaluate(async () => {
      await window.__DOODLAIR_TEST_API__?.triggerAutosaveNow();
    });

    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Recover Unsaved Drafts' })).toBeVisible();
    await page.getByRole('button', { name: 'Restore' }).first().click();

    const restoredOps = await page.evaluate(() => {
      return window.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations.length ?? 0;
    });
    expect(restoredOps).toBe(1);

    // Recovered copy must remain unsaved (null fileToken) so original is never overwritten
    const token = await page.evaluate(() => {
      const api = window.__DOODLAIR_TEST_API__;
      if (!api) return 'missing-api';
      return api.getSnapshot().session.fileToken;
    });
    expect(token).toBeNull();
  });
});
