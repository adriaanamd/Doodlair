import { expect, test } from '@playwright/test';
import { buildPostureFrame } from '../fixtures/fingerPostureFixtures.js';

test.describe('Camera-as-Canvas Finger-Count Gesture Workflow', () => {
  test('supports 1-finger draw, 2-finger select dock, open-palm erase, and 3-finger both clear confirmation', async ({
    page,
  }) => {
    await page.goto('/');

    const token = await page.evaluate(async () => {
      return await window.__DOODLAIR_TEST_API__!.enableReplayTracking();
    });

    // 1. 1-finger DRAW stroke
    await page.evaluate(
      (frames) => window.__DOODLAIR_TEST_API__?.replayFrames(frames),
      [
        buildPostureFrame(100, token, [{ posture: 'one-finger', pointerX: 0.4, pointerY: 0.4 }]),
        buildPostureFrame(180, token, [{ posture: 'one-finger', pointerX: 0.5, pointerY: 0.5 }]),
        buildPostureFrame(220, token, [{ posture: 'neutral' }]),
        buildPostureFrame(340, token, [{ posture: 'neutral' }]),
      ],
    );

    let ops = await page.evaluate(
      () => window.__DOODLAIR_TEST_API__!.getSnapshot().session.document.operations,
    );
    expect(ops).toHaveLength(1);
    expect(ops[0]?.kind === 'stroke' && ops[0].tool).toBe('brush');

    // 2. 2-finger SELECT mode opens AirSelectDock
    await page.evaluate(
      (frames) => window.__DOODLAIR_TEST_API__?.replayFrames(frames),
      [buildPostureFrame(380, token, [{ posture: 'two-fingers', pointerX: 0.5, pointerY: 0.2 }])],
    );
    await expect(page.getByTestId('air-select-dock')).toBeVisible();

    // 3. Open-palm ERASE mode creates eraser operation
    await page.evaluate(
      (frames) => window.__DOODLAIR_TEST_API__?.replayFrames(frames),
      [
        buildPostureFrame(420, token, [{ posture: 'open-palm', pointerX: 0.45, pointerY: 0.45 }]),
        buildPostureFrame(500, token, [{ posture: 'open-palm', pointerX: 0.52, pointerY: 0.52 }]),
        buildPostureFrame(540, token, [{ posture: 'neutral' }]),
        buildPostureFrame(660, token, [{ posture: 'neutral' }]),
      ],
    );

    ops = await page.evaluate(
      () => window.__DOODLAIR_TEST_API__!.getSnapshot().session.document.operations,
    );
    expect(ops).toHaveLength(2);
    expect(ops[1]?.kind === 'stroke' && ops[1].tool).toBe('eraser');

    // 4. 3-finger BOTH hands triggers Clear Canvas confirmation ("Are you sure?") without saving
    await page.evaluate(
      (frames) => window.__DOODLAIR_TEST_API__?.replayFrames(frames),
      [
        buildPostureFrame(700, token, [
          { posture: 'three-fingers', handedness: 'Left', pointerX: 0.3 },
          { posture: 'three-fingers', handedness: 'Right', pointerX: 0.7 },
        ]),
        buildPostureFrame(950, token, [
          { posture: 'three-fingers', handedness: 'Left', pointerX: 0.3 },
          { posture: 'three-fingers', handedness: 'Right', pointerX: 0.7 },
        ]),
        buildPostureFrame(1200, token, [
          { posture: 'three-fingers', handedness: 'Left', pointerX: 0.3 },
          { posture: 'three-fingers', handedness: 'Right', pointerX: 0.7 },
        ]),
      ],
    );
    await expect(page.getByRole('dialog', { name: 'Clear Canvas' })).toBeVisible();
  });
});
