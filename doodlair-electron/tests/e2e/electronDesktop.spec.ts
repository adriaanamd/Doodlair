import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test.describe('AT-07 / AT-12: Packaged Electron desktop security and offline launch', () => {
  test('launches sandboxed Electron window from doodlair://app with camera disabled and working IPC', async () => {
    const tempUserData = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-e2e-userdata-'));
    const mainEntry = path.resolve(import.meta.dirname, '../../dist-electron/main.cjs');
    const electronApp = await electron.launch({
      args: [mainEntry, `--user-data-dir=${tempUserData}`],
      env: {
        ...process.env,
        NODE_ENV: 'production',
      },
    });

    try {
      const page = await electronApp.firstWindow();
      await page.waitForLoadState('domcontentloaded');

      // Served via offline privileged custom scheme
      expect(page.url()).toBe('doodlair://app/index.html');

      // Camera must start disabled
      await expect(page.getByText('Camera Disabled')).toBeVisible();

      // Verify sandbox isolation: Node & Electron internals must NOT exist in renderer
      const sandboxCheck = await page.evaluate(() => ({
        hasRequire: typeof (window as unknown as Record<string, unknown>)['require'] !== 'undefined',
        hasProcess: typeof (window as unknown as Record<string, unknown>)['process'] !== 'undefined',
        hasDesktopBridge: Boolean(window.doodlair?.isDesktop),
      }));
      expect(sandboxCheck).toEqual({
        hasRequire: false,
        hasProcess: false,
        hasDesktopBridge: true,
      });

      // Verify offline model readiness & IPC preferences persistence
      const versionRes = await page.evaluate(() => window.doodlair!.getAppVersion());
      expect(versionRes.ok).toBe(true);
      if (versionRes.ok) {
        expect(versionRes.data.offlineReady).toBe(true);
      }

      const prefUpdate = await page.evaluate(() =>
        window.doodlair!.updatePreferences({ theme: 'light' }),
      );
      expect(prefUpdate.ok && prefUpdate.data.theme).toBe('light');

      // Draw a mouse stroke on canvas in real Electron Chromium
      const canvas = page.getByTestId('doodlair-canvas');
      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        await page.mouse.move(box.x + 150, box.y + 150);
        await page.mouse.down();
        await page.mouse.move(box.x + 280, box.y + 220, { steps: 6 });
        await page.mouse.up();
      }

      const ops = await page.evaluate(
        () => window.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations.length ?? 0,
      );
      expect(ops).toBe(1);
    } finally {
      await electronApp.close();
      await fs.rm(tempUserData, { recursive: true, force: true });
    }
  });
});
