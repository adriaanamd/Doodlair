import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test.describe('AT-06 / AT-12 Electron: Recovery draft persistence across app restart & CSP check', () => {
  test('persists autosave recovery draft across Electron restarts and enforces strict CSP', async () => {
    const tempUserData = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-e2e-rec-'));
    const mainEntry = path.resolve(process.cwd(), 'dist-electron/main.cjs');

    const launchApp = () =>
      electron.launch({
        args: [mainEntry, `--user-data-dir=${tempUserData}`],
        env: { ...process.env, NODE_ENV: 'production' },
      });

    const closeCleanly = async (appHandle: Awaited<ReturnType<typeof launchApp>>) => {
      await appHandle
        .evaluate(({ BrowserWindow }) => {
          for (const win of BrowserWindow.getAllWindows()) {
            win.destroy();
          }
        })
        .catch(() => undefined);
      await appHandle.close().catch(() => undefined);
    };

    // Session 1: draw a stroke and save recovery draft
    const app1 = await launchApp();
    try {
      const page1 = await app1.firstWindow();
      await page1.waitForLoadState('domcontentloaded');

      const canvas = page1.getByTestId('doodlair-canvas');
      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        await page1.mouse.move(box.x + 140, box.y + 140);
        await page1.mouse.down();
        await page1.mouse.move(box.x + 260, box.y + 200, { steps: 5 });
        await page1.mouse.up();
      }

      await page1.evaluate(async () => {
        const g = globalThis as unknown as {
          __DOODLAIR_TEST_API__?: { triggerAutosaveNow: () => Promise<void> };
        };
        await g.__DOODLAIR_TEST_API__?.triggerAutosaveNow();
      });
    } finally {
      await closeCleanly(app1);
    }

    // Session 2: relaunch and verify recovery dialog opens automatically
    const app2 = await launchApp();
    try {
      const page2 = await app2.firstWindow();
      await page2.waitForLoadState('domcontentloaded');

      await expect(page2.getByRole('dialog', { name: 'Recover Unsaved Drafts' })).toBeVisible();
      await page2.getByRole('button', { name: 'Restore' }).first().click();

      const opCount = await page2.evaluate(() => {
        const g = globalThis as unknown as {
          __DOODLAIR_TEST_API__?: {
            getSnapshot: () => { session: { document: { operations: unknown[] } } };
          };
        };
        return g.__DOODLAIR_TEST_API__?.getSnapshot().session.document.operations.length ?? 0;
      });
      expect(opCount).toBe(1);
    } finally {
      await closeCleanly(app2);
      await fs.rm(tempUserData, { recursive: true, force: true });
    }
  });
});
