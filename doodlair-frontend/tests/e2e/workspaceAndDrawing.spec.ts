import { expect, test } from '@playwright/test';

test.describe('AT-01 / AT-04: New canvas, mouse drawing, eraser, undo/redo, and zoom', () => {
  test('creates a canvas, draws and erases strokes, and supports undo/redo and zoom', async ({ page }) => {
    await page.goto('/');

    // Camera starts strictly disabled
    await expect(page.getByText('Camera Disabled')).toBeVisible();

    // Create new 1280x720 canvas via File -> New Canvas
    await page.getByRole('button', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: /New Canvas/i }).click();
    await page.getByLabel('Project Title').fill('Playwright Studio Test');
    await page.getByLabel('Width (px)').fill('1280');
    await page.getByLabel('Height (px)').fill('720');
    await page.getByRole('button', { name: 'Create Canvas' }).click();

    await expect(page.getByText('1280 × 720')).toBeVisible();

    const canvas = page.getByTestId('doodlair-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;

    // Draw a mouse brush stroke
    await page.mouse.move(box.x + 150, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + 240, { steps: 8 });
    await page.mouse.up();

    // Switch to Eraser and erase across the stroke
    await page.getByRole('button', { name: 'Eraser (E)' }).click();
    await page.mouse.move(box.x + 200, box.y + 180);
    await page.mouse.down();
    await page.mouse.move(box.x + 280, box.y + 210, { steps: 5 });
    await page.mouse.up();

    let opCount = await page.evaluate(() => {
      return window.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations.length ?? 0;
    });
    expect(opCount).toBe(2);

    // Undo eraser stroke, then redo
    await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
    opCount = await page.evaluate(() => {
      return window.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations.length ?? 0;
    });
    expect(opCount).toBe(1);

    await page.getByRole('button', { name: 'Redo (Ctrl+Y)' }).click();
    opCount = await page.evaluate(() => {
      return window.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations.length ?? 0;
    });
    expect(opCount).toBe(2);

    // Zoom in and Fit
    const initialZoom = await page.getByLabel('Zoom percentage').textContent();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    const zoomedLabel = await page.getByLabel('Zoom percentage').textContent();
    expect(zoomedLabel).not.toBe(initialZoom);

    await page.getByRole('button', { name: 'Fit' }).click();
  });
});
