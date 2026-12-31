import React, { useEffect, useState } from 'react';
import type { CameraSnapshot } from '../../vision/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface CameraSetupDialogProps {
  readonly open: boolean;
  readonly cameraSnapshot: CameraSnapshot;
  readonly selectedCameraId: string | null;
  readonly showPreview: boolean;
  readonly onRefreshDevices: () => Promise<void>;
  readonly onStartCamera: (deviceId: string | null) => Promise<void>;
  readonly onStopCamera: () => void;
  readonly onTogglePreview: (show: boolean) => void;
  readonly onClose: () => void;
}

export const CameraSetupDialog: React.FC<CameraSetupDialogProps> = ({
  open,
  cameraSnapshot,
  selectedCameraId,
  showPreview,
  onRefreshDevices,
  onStartCamera,
  onStopCamera,
  onTogglePreview,
  onClose,
}) => {
  const [deviceChoice, setDeviceChoice] = useState<string>(selectedCameraId ?? '');

  useEffect(() => {
    if (open) {
      void onRefreshDevices();
      setDeviceChoice(selectedCameraId ?? cameraSnapshot.selectedDeviceId ?? '');
    }
  }, [open, onRefreshDevices, selectedCameraId, cameraSnapshot.selectedDeviceId]);

  return (
    <ModalDialog
      open={open}
      title="Camera Setup & Privacy"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Done
          </button>
          {cameraSnapshot.status === 'active' ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void onStartCamera(deviceChoice || null)}
              >
                Switch to Selected Camera
              </button>
              <button type="button" className="btn btn-danger" onClick={onStopCamera}>
                Stop Camera
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void onStartCamera(deviceChoice || null)}
            >
              Enable Selected Camera
            </button>
          )}
        </>
      }
    >
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 8,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          fontSize: 12.5,
          color: 'var(--text-secondary)',
        }}
      >
        <strong>Local Processing Notice:</strong> Video frames are processed solely in-memory for
        hand-landmark tracking. Doodlair never records, uploads, or stores camera footage.
      </div>

      <div className="field-row">
        <span id="camera-device-label">Camera Device</span>
        <div className="camera-device-picker" role="group" aria-labelledby="camera-device-label">
          <button
            type="button"
            className="btn camera-device-option"
            aria-pressed={deviceChoice === ''}
            onClick={() => setDeviceChoice('')}
          >
            System Default Camera
          </button>
          {cameraSnapshot.devices.map((device) => (
            <button
              key={device.deviceId}
              type="button"
              className="btn camera-device-option"
              aria-pressed={deviceChoice === device.deviceId}
              onClick={() => setDeviceChoice(device.deviceId)}
            >
              {device.label}
            </button>
          ))}
          <button
            type="button"
            className="btn camera-device-refresh"
            onClick={() => void onRefreshDevices()}
          >
            Refresh
          </button>
        </div>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={showPreview}
          onChange={(e) => onTogglePreview(e.target.checked)}
        />
        <span>Show live camera preview inside Gesture Controls panel</span>
      </label>

      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
        Current camera status: <strong>{cameraSnapshot.status}</strong>
      </div>

      {cameraSnapshot.errorMessage ? (
        <div role="alert" style={{ color: 'var(--status-warn)', fontSize: 12.5 }}>
          {cameraSnapshot.errorMessage}
        </div>
      ) : null}
    </ModalDialog>
  );
};
