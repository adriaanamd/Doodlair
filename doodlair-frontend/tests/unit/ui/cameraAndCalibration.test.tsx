// @vitest-environment jsdom
import '../../setupUi.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CALIBRATION_PROFILE } from '../../../src/shared/index.js';
import { CameraSetupDialog } from '../../../src/features/camera/CameraSetupDialog.js';
import { CalibrationWizardDialog } from '../../../src/features/calibration/CalibrationWizardDialog.js';
import { GestureControlsPanel } from '../../../src/features/camera/GestureControlsPanel.js';

describe('UI camera setup, gesture controls, and calibration wizard', () => {
  it('renders GestureControlsPanel with text+icon status and camera error banner', () => {
    const onToggle = vi.fn();
    render(
      <GestureControlsPanel
        gestureMode="finger-board"
        gestureState="disabled"
        airSubMode="neutral"
        airPaused={false}
        pinchRatio={null}
        cameraSnapshot={{
          status: 'denied',
          selectedDeviceId: null,
          devices: [],
          errorMessage: 'Camera permission denied.',
        }}
        cameraStream={null}
        showPreview={true}
        cameraAsCanvas={true}
        mirrored={true}
        onToggleCamera={onToggle}
        onTogglePreview={vi.fn()}
        onToggleCameraAsCanvas={vi.fn()}
        onToggleAirPause={vi.fn()}
        onOpenCameraSetup={vi.fn()}
        onOpenCalibration={vi.fn()}
      />,
    );

    expect(screen.getByText('Camera Disabled')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Camera permission denied.');
    fireEvent.click(screen.getByRole('button', { name: 'Enable Camera' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('allows device selection in CameraSetupDialog', () => {
    const onStart = vi.fn().mockResolvedValue(undefined);
    render(
      <CameraSetupDialog
        open={true}
        cameraSnapshot={{
          status: 'disabled',
          selectedDeviceId: null,
          devices: [{ deviceId: 'cam-1', label: 'Studio Cam' }],
          errorMessage: null,
        }}
        selectedCameraId={null}
        showPreview={true}
        onRefreshDevices={vi.fn().mockResolvedValue(undefined)}
        onStartCamera={onStart}
        onStopCamera={vi.fn()}
        onTogglePreview={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const studioCam = screen.getByRole('button', { name: 'Studio Cam' });
    fireEvent.click(studioCam);
    expect(studioCam.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Enable Selected Camera' }));
    expect(onStart).toHaveBeenCalledWith('cam-1');
  });

  it('validates hysteresis separation in CalibrationWizardDialog', () => {
    const onSave = vi.fn();
    render(
      <CalibrationWizardDialog
        open={true}
        currentProfile={DEFAULT_CALIBRATION_PROFILE}
        livePinchRatio={0.45}
        liveNormalizedPointer={{ x: 0.5, y: 0.5 }}
        onSaveProfile={onSave}
        onResetDefaults={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Pinch Engage Threshold/i), {
      target: { value: '0.55' },
    });
    fireEvent.change(screen.getByLabelText(/Pinch Release Threshold/i), {
      target: { value: '0.50' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Calibration' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Pinch Release Threshold/i), {
      target: { value: '0.68' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Calibration' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
