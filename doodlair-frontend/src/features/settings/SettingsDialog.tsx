import React, { useState } from 'react';
import {
  DEFAULT_PREFERENCES,
  type GestureMode,
  type ThemeMode,
  type UserPreferences,
} from '../../shared/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface SettingsDialogProps {
  readonly open: boolean;
  readonly preferences: UserPreferences;
  readonly onSave: (patch: Partial<UserPreferences>) => void;
  readonly onResetDefaults: () => void;
  readonly onClose: () => void;
}

export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  open,
  preferences,
  onSave,
  onResetDefaults,
  onClose,
}) => {
  const [theme, setTheme] = useState<ThemeMode>(preferences.theme);
  const [gestureMode, setGestureMode] = useState<GestureMode>(preferences.gestureMode);
  const [cameraAsCanvas, setCameraAsCanvas] = useState(preferences.cameraAsCanvas);
  const [smoothing, setSmoothing] = useState(preferences.calibration.smoothingFactor);
  const [armingMs, setArmingMs] = useState(preferences.calibration.armingDurationMs);
  const [adaptiveRate, setAdaptiveRate] = useState(preferences.adaptiveFrameRate);
  const [enableDiagnostics, setEnableDiagnostics] = useState(preferences.enableDiagnostics);

  const handleSave = () => {
    onSave({
      theme,
      gestureMode,
      cameraAsCanvas,
      adaptiveFrameRate: adaptiveRate,
      enableDiagnostics,
      calibration: {
        ...preferences.calibration,
        smoothingFactor: smoothing,
        armingDurationMs: armingMs,
      },
    });
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      title="Settings"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onResetDefaults();
              setTheme(DEFAULT_PREFERENCES.theme);
              setGestureMode(DEFAULT_PREFERENCES.gestureMode);
              setCameraAsCanvas(DEFAULT_PREFERENCES.cameraAsCanvas);
              setSmoothing(DEFAULT_PREFERENCES.calibration.smoothingFactor);
              setArmingMs(DEFAULT_PREFERENCES.calibration.armingDurationMs);
              setAdaptiveRate(DEFAULT_PREFERENCES.adaptiveFrameRate);
              setEnableDiagnostics(DEFAULT_PREFERENCES.enableDiagnostics);
            }}
          >
            Reset Defaults
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            Save Settings
          </button>
        </>
      }
    >
      <label className="field-row">
        <span>Interface Theme</span>
        <select
          className="select-input"
          value={theme}
          onChange={(e) => setTheme(e.target.value as ThemeMode)}
        >
          <option value="graphite">Graphite (Dark)</option>
          <option value="light">Light Studio</option>
        </select>
      </label>

      <label className="field-row">
        <span>Air Gesture Mode</span>
        <select
          className="select-input"
          value={gestureMode}
          onChange={(e) => setGestureMode(e.target.value as GestureMode)}
        >
          <option value="finger-board">Finger-Count Board (1 Draw, 2 Select, 3 Save, Palm Erase)</option>
          <option value="pinch">Classic Pinch Mode</option>
        </select>
      </label>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={cameraAsCanvas}
          onChange={(e) => setCameraAsCanvas(e.target.checked)}
        />
        <span>Render live camera feed as canvas background when enabled</span>
      </label>

      <label className="field-row">
        <div className="field-label-row">
          <span>Air Pointer Responsiveness (Smoothing)</span>
          <span className="mono-num">{smoothing.toFixed(2)}</span>
        </div>
        <input
          type="range"
          className="range-input"
          min={0.1}
          max={0.95}
          step={0.05}
          value={smoothing}
          onChange={(e) => setSmoothing(Number(e.target.value))}
        />
      </label>

      <label className="field-row">
        <div className="field-label-row">
          <span>Pinch Confirmation Window</span>
          <span className="mono-num">{armingMs} ms</span>
        </div>
        <input
          type="range"
          className="range-input"
          min={30}
          max={250}
          step={5}
          value={armingMs}
          onChange={(e) => setArmingMs(Number(e.target.value))}
        />
      </label>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={adaptiveRate}
          onChange={(e) => setAdaptiveRate(e.target.checked)}
        />
        <span>Adaptive CPU tracking rate when inference exceeds frame budget</span>
      </label>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={enableDiagnostics}
          onChange={(e) => setEnableDiagnostics(e.target.checked)}
        />
        <span>Collect local performance diagnostics (no camera video logging)</span>
      </label>
    </ModalDialog>
  );
};
