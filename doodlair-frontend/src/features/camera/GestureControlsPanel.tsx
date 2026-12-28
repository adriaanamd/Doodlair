import React, { useEffect, useRef } from 'react';
import type { GestureTrackingState } from '../../domain/index.js';
import type { CameraSnapshot } from '../../vision/index.js';
import { CameraIcon } from '../../ui/icons/StudioIcons.js';

export interface GestureControlsPanelProps {
  readonly gestureState: GestureTrackingState;
  readonly airPaused: boolean;
  readonly pinchRatio: number | null;
  readonly cameraSnapshot: CameraSnapshot;
  readonly cameraStream: MediaStream | null;
  readonly showPreview: boolean;
  readonly mirrored: boolean;
  readonly onToggleCamera: () => void;
  readonly onTogglePreview: () => void;
  readonly onToggleAirPause: () => void;
  readonly onOpenCameraSetup: () => void;
  readonly onOpenCalibration: () => void;
}

const TRACKING_LABELS: Record<GestureTrackingState, { label: string; color: string }> = {
  disabled: { label: 'Camera Disabled', color: 'var(--text-muted)' },
  initializing: { label: 'Initializing Model', color: 'var(--status-arming)' },
  searching: { label: 'Searching for Hand', color: 'var(--status-warn)' },
  hover: { label: 'Ready (Hover)', color: 'var(--status-ready)' },
  arming: { label: 'Confirming Pinch', color: 'var(--status-arming)' },
  drawing: { label: 'Drawing Active', color: 'var(--status-drawing)' },
  lost: { label: 'Tracking Lost', color: 'var(--status-warn)' },
  error: { label: 'Tracking Error', color: 'var(--status-error)' },
};

export const GestureControlsPanel: React.FC<GestureControlsPanelProps> = ({
  gestureState,
  airPaused,
  pinchRatio,
  cameraSnapshot,
  cameraStream,
  showPreview,
  mirrored,
  onToggleCamera,
  onTogglePreview,
  onToggleAirPause,
  onOpenCameraSetup,
  onOpenCalibration,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (cameraStream && showPreview) {
      video.srcObject = cameraStream;
      void video.play().catch(() => undefined);
    } else {
      video.srcObject = null;
    }
  }, [cameraStream, showPreview]);

  const statusMeta = TRACKING_LABELS[gestureState];
  const isEnabled = gestureState !== 'disabled';
  const pinchFillPct =
    pinchRatio === null ? 0 : Math.max(0, Math.min(100, (1 - pinchRatio) * 100));

  return (
    <section className="inspector-section" aria-label="Gesture controls">
      <h3 className="section-heading">Air Gesture Controls</h3>

      <div className="status-pill" role="status" aria-live="polite">
        <span
          className="status-dot"
          style={{ backgroundColor: statusMeta.color }}
          aria-hidden="true"
        />
        <span>{airPaused && isEnabled ? 'Air Mode Paused' : statusMeta.label}</span>
      </div>

      {cameraSnapshot.errorMessage ? (
        <div
          role="alert"
          style={{
            fontSize: 12,
            color: 'var(--status-warn)',
            background: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            borderRadius: 6,
            padding: '7px 9px',
          }}
        >
          {cameraSnapshot.errorMessage}
        </div>
      ) : null}

      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          className={`btn ${isEnabled ? 'btn-danger' : 'btn-primary'}`}
          style={{ flex: 1 }}
          onClick={onToggleCamera}
        >
          <CameraIcon size={15} />
          <span>{isEnabled ? 'Disable Camera' : 'Enable Camera'}</span>
        </button>

        {isEnabled ? (
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={airPaused}
            title="Pause Air Mode (P)"
            onClick={onToggleAirPause}
          >
            {airPaused ? 'Resume' : 'Pause'}
          </button>
        ) : null}
      </div>

      {isEnabled ? (
        <div className="field-row">
          <div className="field-label-row">
            <span>Pinch Closure</span>
            <span className="mono-num">
              {pinchRatio !== null ? pinchRatio.toFixed(2) : '--'}
            </span>
          </div>
          <div className="pinch-meter-track" aria-hidden="true">
            <div className="pinch-meter-fill" style={{ width: `${pinchFillPct}%` }} />
          </div>
        </div>
      ) : null}

      {isEnabled && showPreview && cameraStream ? (
        <div className="camera-preview-frame">
          <video
            ref={videoRef}
            className={`camera-preview-video ${mirrored ? 'mirrored' : ''}`}
            muted
            playsInline
            aria-label="Live camera preview"
          />
        </div>
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button type="button" className="btn btn-sm" onClick={onTogglePreview}>
          {showPreview ? 'Hide Preview' : 'Show Preview'}
        </button>
        <button type="button" className="btn btn-sm" onClick={onOpenCameraSetup}>
          Camera Setup
        </button>
        <button type="button" className="btn btn-sm" onClick={onOpenCalibration}>
          Calibrate
        </button>
      </div>
    </section>
  );
};
