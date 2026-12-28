import { expect, test } from '@playwright/test';
import { buildPinchAndLossTrace } from '../fixtures/landmarkFixtures.js';

test.describe('AT-03: Deterministic air-gesture replay drawing', () => {
  test('replays pinch/loss/reacquire landmark trace without creating bridge strokes', async ({ page }) => {
    await page.goto('/');

    // Switch to Classic Pinch mode for deterministic pinch trace fixture
    await page.getByRole('button', { name: 'Tools' }).click();
    await page.getByRole('menuitem', { name: /Settings/i }).click();
    await page.getByLabel('Air Gesture Mode').selectOption('pinch');
    await page.getByRole('button', { name: 'Save Settings' }).click();

    const result = await page.evaluate(async () => {
      const api = window.__DOODLAIR_TEST_API__;
      if (!api) throw new Error('Test API missing');
      const token = await api.enableReplayTracking();
      return token;
    });

    const trace = buildPinchAndLossTrace(result);
    await page.evaluate((frames) => {
      window.__DOODLAIR_TEST_API__?.replayFrames(frames);
    }, trace);

    const ops = await page.evaluate(() => {
      return window.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations ?? [];
    });
    expect(ops).toHaveLength(2);
    expect(ops[0]?.kind).toBe('stroke');
    expect(ops[1]?.kind).toBe('stroke');
  });
});
