import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test.describe('AT-07 / AT-12: Packaged Electron desktop security and offline launch', () => {
  test('launches sandboxed Electron window from doodlair://app with camera disabled and working IPC', async () => {
    const tempUserData = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-e2e-userdata-'));
    const mainEntry = path.resolve(process.cwd(), 'dist-electron/main.cjs');
    const electronApp = await electron.launch({
      args: [mainEntry, `--user-data-dir=${tempUserData}`, '--use-fake-device-for-media-stream'],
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
      const sandboxCheck = await page.evaluate(() => {
        const g = globalThis as unknown as Record<string, unknown> & {
          doodlair?: { isDesktop?: boolean };
        };
        return {
          hasRequire: typeof g['require'] !== 'undefined',
          hasProcess: typeof g['process'] !== 'undefined',
          hasDesktopBridge: Boolean(g.doodlair?.isDesktop),
        };
      });
      expect(sandboxCheck).toEqual({
        hasRequire: false,
        hasProcess: false,
        hasDesktopBridge: true,
      });

      // Verify offline model readiness & IPC preferences persistence
      const versionRes = await page.evaluate(() => {
        const g = globalThis as unknown as {
          doodlair: { getAppVersion: () => Promise<{ ok: boolean; data: { offlineReady: boolean } }> };
        };
        return g.doodlair.getAppVersion();
      });
      expect(versionRes.ok).toBe(true);
      if (versionRes.ok) {
        expect(versionRes.data.offlineReady).toBe(true);
      }

      const prefUpdate = await page.evaluate(() => {
        const g = globalThis as unknown as {
          doodlair: {
            updatePreferences: (p: { theme: string }) => Promise<{ ok: boolean; data: { theme: string } }>;
          };
        };
        return g.doodlair.updatePreferences({ theme: 'light' });
      });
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

      const ops = await page.evaluate(() => {
        const g = globalThis as unknown as {
          __DOODLAIR_TEST_API__?: {
            getSnapshot: () => { session: { document: { operations: unknown[] } } };
          };
        };
        return g.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations.length ?? 0;
      });
      expect(ops).toBe(1);

      // Click Enable Camera and verify offline MediaPipe worker + WASM + model initialize cleanly
      await page.getByRole('button', { name: 'Enable Camera' }).click();
      await expect(page.getByRole('button', { name: 'Disable Camera' })).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByText(/Searching for Hand|Ready \(Hover\)/)).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByText(/Unable to start vision tracking/i)).toHaveCount(0);

      // Disable camera cleanly
      await page.getByRole('button', { name: 'Disable Camera' }).click();
      await expect(page.getByText('Camera Disabled')).toBeVisible();
    } finally {
      await electronApp
        .evaluate(({ BrowserWindow }) => {
          for (const win of BrowserWindow.getAllWindows()) {
            win.destroy();
          }
        })
        .catch(() => undefined);
      await electronApp.close().catch(() => undefined);
      await fs.rm(tempUserData, { recursive: true, force: true });
    }
  });
});
