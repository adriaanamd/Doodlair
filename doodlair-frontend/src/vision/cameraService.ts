export interface CameraDeviceInfo {
  readonly deviceId: string;
  readonly label: string;
}

export type CameraServiceStatus =
  | 'disabled'
  | 'initializing'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'error';

export interface CameraSnapshot {
  readonly status: CameraServiceStatus;
  readonly selectedDeviceId: string | null;
  readonly devices: readonly CameraDeviceInfo[];
  readonly errorMessage: string | null;
}

export class CameraService {
  private stream: MediaStream | null = null;
  private status: CameraServiceStatus = 'disabled';
  private selectedDeviceId: string | null = null;
  private devices: CameraDeviceInfo[] = [];
  private errorMessage: string | null = null;
  private readonly listeners = new Set<(snapshot: CameraSnapshot) => void>();

  getSnapshot(): CameraSnapshot {
    return {
      status: this.status,
      selectedDeviceId: this.selectedDeviceId,
      devices: this.devices,
      errorMessage: this.errorMessage,
    };
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  subscribe(listener: (snapshot: CameraSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  async refreshDevices(): Promise<readonly CameraDeviceInfo[]> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.enumerateDevices !== 'function'
    ) {
      this.devices = [];
      this.emit();
      return this.devices;
    }

    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all.filter((d) => d.kind === 'videoinput');
      this.devices = videoInputs.map((d, index) => ({
        deviceId: d.deviceId,
        label: d.label.trim() || `Camera ${index + 1}`,
      }));
      this.emit();
      return this.devices;
    } catch {
      this.devices = [];
      this.emit();
      return this.devices;
    }
  }

  async start(preferredDeviceId?: string | null): Promise<MediaStream | null> {
    this.stop();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.status = 'unavailable';
      this.errorMessage = 'Camera capture API is unavailable in this environment.';
      this.emit();
      return null;
    }

    this.status = 'initializing';
    this.errorMessage = null;
    this.emit();

    const videoConstraints: MediaTrackConstraints = {
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 30, max: 30 },
    };
    if (preferredDeviceId) {
      videoConstraints.deviceId = { exact: preferredDeviceId };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });

      this.stream = stream;
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings();
      this.selectedDeviceId = settings?.deviceId ?? preferredDeviceId ?? null;

      if (track) {
        track.addEventListener('ended', () => {
          this.handleUnexpectedTrackEnd();
        });
      }

      await this.refreshDevices();
      this.status = 'active';
      this.errorMessage = null;
      this.emit();
      return stream;
    } catch (error) {
      this.stopStreamOnly();
      const errName = error instanceof DOMException ? error.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        this.status = 'denied';
        this.errorMessage =
          'Camera access was denied. Enable camera permission or continue drawing with mouse or pen.';
      } else if (errName === 'NotFoundError' || errName === 'OverconstrainedError') {
        this.status = 'unavailable';
        this.errorMessage =
          'Selected camera was not found. Connect a webcam or continue with mouse or pen.';
      } else if (errName === 'NotReadableError') {
        this.status = 'error';
        this.errorMessage = 'Camera is currently in use by another application.';
      } else {
        this.status = 'error';
        this.errorMessage =
          error instanceof Error ? error.message : 'Unable to initialize camera stream.';
      }
      this.emit();
      return null;
    }
  }

  private handleUnexpectedTrackEnd(): void {
    this.stopStreamOnly();
    this.status = 'unavailable';
    this.errorMessage = 'Camera disconnected. Active stroke ended safely; mouse drawing remains available.';
    this.emit();
  }

  private stopStreamOnly(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore teardown errors
        }
      }
      this.stream = null;
    }
  }

  stop(): void {
    this.stopStreamOnly();
    this.status = 'disabled';
    this.errorMessage = null;
    this.emit();
  }
}
