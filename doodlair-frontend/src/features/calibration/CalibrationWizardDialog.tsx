import React, { useState } from 'react';
import {
  DEFAULT_CALIBRATION_PROFILE,
  type CalibrationProfile,
  type DominantHand,
} from '../../shared/index.js';
import {
  MIN_CALIBRATION_SAMPLES,
  solveCalibrationProfile,
  type Point2D,
} from '../../domain/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface CalibrationWizardDialogProps {
  readonly open: boolean;
  readonly currentProfile: CalibrationProfile;
  readonly livePinchRatio: number | null;
  readonly liveNormalizedPointer: Point2D | null;
  readonly onSaveProfile: (profile: CalibrationProfile) => void;
  readonly onResetDefaults: () => void;
  readonly onClose: () => void;
}

export const CalibrationWizardDialog: React.FC<CalibrationWizardDialogProps> = ({
  open,
  currentProfile,
  livePinchRatio,
  liveNormalizedPointer,
  onSaveProfile,
  onResetDefaults,
  onClose,
}) => {
  const [dominantHand, setDominantHand] = useState<DominantHand>(currentProfile.dominantHand);
  const [mirrored, setMirrored] = useState<boolean>(currentProfile.mirrored);
  const [engageRatio, setEngageRatio] = useState<number>(currentProfile.pinchEngageRatio);
  const [releaseRatio, setReleaseRatio] = useState<number>(currentProfile.pinchReleaseRatio);
  const [openSamples, setOpenSamples] = useState<number[]>([]);
  const [pinchSamples, setPinchSamples] = useState<number[]>([]);
  const [reachPoints, setReachPoints] = useState<Point2D[]>([]);
  const [error, setError] = useState<string | null>(null);

  const captureOpenSample = () => {
    if (livePinchRatio === null) {
      setError('No active hand detected. Enable your camera or adjust thresholds manually below.');
      return;
    }
    setError(null);
    setOpenSamples((prev) => [...prev, livePinchRatio]);
  };

  const capturePinchSample = () => {
    if (livePinchRatio === null) {
      setError('No active hand detected. Enable your camera or adjust thresholds manually below.');
      return;
    }
    setError(null);
    setPinchSamples((prev) => [...prev, livePinchRatio]);
  };

  const captureReachPoint = () => {
    if (!liveNormalizedPointer) {
      setError('No active hand detected to record reach corner.');
      return;
    }
    setError(null);
    setReachPoints((prev) => [...prev, liveNormalizedPointer]);
  };

  const handleSolveFromSamples = () => {
    const res = solveCalibrationProfile({
      dominantHand,
      mirrored,
      reachPoints,
      openRatios: openSamples,
      pinchRatios: pinchSamples,
      armingDurationMs: currentProfile.armingDurationMs,
      smoothingFactor: currentProfile.smoothingFactor,
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setError(null);
    setEngageRatio(res.profile.pinchEngageRatio);
    setReleaseRatio(res.profile.pinchReleaseRatio);
    onSaveProfile(res.profile);
    onClose();
  };

  const handleSaveManual = () => {
    if (releaseRatio <= engageRatio + 0.03) {
      setError('Release threshold must be at least 0.04 higher than engage threshold.');
      return;
    }
    setError(null);
    onSaveProfile({
      ...currentProfile,
      dominantHand,
      mirrored,
      pinchEngageRatio: engageRatio,
      pinchReleaseRatio: releaseRatio,
      calibratedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      title="Gesture Calibration"
      wide
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onResetDefaults();
              setDominantHand(DEFAULT_CALIBRATION_PROFILE.dominantHand);
              setMirrored(DEFAULT_CALIBRATION_PROFILE.mirrored);
              setEngageRatio(DEFAULT_CALIBRATION_PROFILE.pinchEngageRatio);
              setReleaseRatio(DEFAULT_CALIBRATION_PROFILE.pinchReleaseRatio);
              setOpenSamples([]);
              setPinchSamples([]);
              setReachPoints([]);
              setError(null);
            }}
          >
            Reset Defaults
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          {openSamples.length >= MIN_CALIBRATION_SAMPLES &&
          pinchSamples.length >= MIN_CALIBRATION_SAMPLES ? (
            <button type="button" className="btn btn-primary" onClick={handleSolveFromSamples}>
              Apply Sampled Calibration
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleSaveManual}>
              Save Calibration
            </button>
          )}
        </>
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <label className="field-row">
          <span>Dominant Hand</span>
          <select
            className="select-input"
            value={dominantHand}
            onChange={(e) => setDominantHand(e.target.value as DominantHand)}
          >
            <option value="right">Right Hand</option>
            <option value="left">Left Hand</option>
          </select>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 20 }}>
          <input
            type="checkbox"
            checked={mirrored}
            onChange={(e) => setMirrored(e.target.checked)}
          />
          <span>Mirror horizontal camera movement</span>
        </label>
      </div>

      <div
        style={{
          padding: 12,
          borderRadius: 8,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div className="field-label-row">
          <span>Guided Sample Capture (optional with live camera)</span>
          <span className="mono-num">
            Live ratio: {livePinchRatio !== null ? livePinchRatio.toFixed(2) : '--'}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={captureOpenSample}>
            Capture Open Hand ({openSamples.length}/{MIN_CALIBRATION_SAMPLES})
          </button>
          <button type="button" className="btn btn-sm" onClick={capturePinchSample}>
            Capture Pinch ({pinchSamples.length}/{MIN_CALIBRATION_SAMPLES})
          </button>
          <button type="button" className="btn btn-sm" onClick={captureReachPoint}>
            Capture Reach Corner ({reachPoints.length}/4)
          </button>
        </div>
      </div>

      <label className="field-row">
        <div className="field-label-row">
          <span>Pinch Engage Threshold</span>
          <span className="mono-num">{engageRatio.toFixed(2)}</span>
        </div>
        <input
          type="range"
          className="range-input"
          min={0.12}
          max={0.6}
          step={0.01}
          value={engageRatio}
          onChange={(e) => setEngageRatio(Number(e.target.value))}
        />
      </label>

      <label className="field-row">
        <div className="field-label-row">
          <span>Pinch Release Threshold (Hysteresis)</span>
          <span className="mono-num">{releaseRatio.toFixed(2)}</span>
        </div>
        <input
          type="range"
          className="range-input"
          min={0.18}
          max={0.85}
          step={0.01}
          value={releaseRatio}
          onChange={(e) => setReleaseRatio(Number(e.target.value))}
        />
      </label>

      {error ? (
        <div role="alert" style={{ color: 'var(--status-error)', fontSize: 12.5 }}>
          {error}
        </div>
      ) : null}
    </ModalDialog>
  );
};
