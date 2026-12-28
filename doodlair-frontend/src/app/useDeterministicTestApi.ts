import { useEffect } from 'react';
import type { ApplicationController, ApplicationSnapshot } from '../application/index.js';
import type { HandLandmarkFrame } from '../domain/index.js';
import type { DesktopBridge } from '../shared/index.js';
import { DeterministicReplayVisionAdapter } from '../vision/index.js';

declare global {
  interface Window {
    __DOODLAIR_TEST_API__?: {
      getSnapshot: () => ApplicationSnapshot;
      enableReplayTracking: () => Promise<number>;
      replayFrames: (frames: readonly HandLandmarkFrame[]) => void;
      triggerAutosaveNow: () => Promise<void>;
    };
  }
}

export const useDeterministicTestApi = (
  bridge: DesktopBridge,
  controller: ApplicationController,
) => {
  useEffect(() => {
    const replayAdapter = new DeterministicReplayVisionAdapter();
    window.__DOODLAIR_TEST_API__ = {
      getSnapshot: () => controller.getSnapshot(),
      enableReplayTracking: async () => {
        await replayAdapter.initialize();
        replayAdapter.onFrameResult((frame, diag) => {
          controller.processGestureFrame(frame, diag);
        });
        const token = controller.enableGestureTracking();
        controller.markGestureReady();
        return token;
      },
      replayFrames: (frames) => {
        replayAdapter.replayTrace(frames);
      },
      triggerAutosaveNow: async () => {
        const doc = controller.getSnapshot().session.document;
        await bridge.saveRecoveryDraft(doc);
      },
    };
    return () => {
      replayAdapter.dispose();
      delete window.__DOODLAIR_TEST_API__;
    };
  }, [bridge, controller]);
};
