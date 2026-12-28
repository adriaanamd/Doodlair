// @vitest-environment jsdom
import '../../setupUi.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES } from '../../../src/shared/index.js';
import { SettingsDialog } from '../../../src/features/settings/SettingsDialog.js';
import { DiagnosticsDialog } from '../../../src/features/settings/DiagnosticsDialog.js';
import { AboutDialog } from '../../../src/features/settings/AboutDialog.js';

describe('UI settings, diagnostics, and about dialogs', () => {
  it('saves updated theme and preferences in SettingsDialog', () => {
    const onSave = vi.fn();
    render(
      <SettingsDialog
        open={true}
        preferences={DEFAULT_PREFERENCES}
        onSave={onSave}
        onResetDefaults={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Interface Theme'), { target: { value: 'light' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ theme: 'light' }));
  });

  it('requires opt-in before displaying DiagnosticsDialog metrics and renders About notices', () => {
    const onEnable = vi.fn();
    const { rerender } = render(
      <DiagnosticsDialog
        open={true}
        enabled={false}
        diagnostics={{
          adapterMode: 'none',
          processedFps: 0,
          lastInferenceMs: 0,
          droppedFrames: 0,
          throttled: false,
          renderFps: 60,
        }}
        gestureState="disabled"
        operationCount={0}
        onEnableDiagnostics={onEnable}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Enable Diagnostics' }));
    expect(onEnable).toHaveBeenCalledTimes(1);

    rerender(
      <DiagnosticsDialog
        open={true}
        enabled={true}
        diagnostics={{
          adapterMode: 'mediapipe-worker',
          processedFps: 30,
          lastInferenceMs: 14.2,
          droppedFrames: 1,
          throttled: false,
          renderFps: 60,
        }}
        gestureState="hover"
        operationCount={3}
        onEnableDiagnostics={onEnable}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText('30 fps')).toBeInTheDocument();
    expect(screen.getByText('14.2 ms')).toBeInTheDocument();

    render(
      <AboutDialog
        open={true}
        versionInfo={{
          name: 'Doodlair',
          version: '0.1.0',
          platform: 'win32',
          electronVersion: '45.8.2',
          offlineReady: true,
          thirdPartyNotices: [
            { packageName: 'React', license: 'MIT', purpose: 'UI' },
          ],
        }}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(/Offline Model Ready: Yes/i)).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
  });
});
