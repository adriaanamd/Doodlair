export const PROJECT_FORMAT_VERSION = 1 as const;

export const MIN_CANVAS_WIDTH = 64;
export const MIN_CANVAS_HEIGHT = 64;
export const MAX_CANVAS_WIDTH = 4096;
export const MAX_CANVAS_HEIGHT = 4096;
export const MAX_CANVAS_PIXELS = 16_000_000;

export const MAX_PROJECT_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_STROKE_POINTS_TOTAL = 1_000_000;
export const MAX_STROKE_POINTS_SINGLE = 250_000;
export const MAX_OPERATIONS = 50_000;
export const MAX_HISTORY_ENTRIES = 100;
export const MAX_RECENT_PROJECTS = 12;

export const MAX_RECOVERY_SNAPSHOTS = 20;
export const AUTOSAVE_INTERVAL_MS = 30_000;

export const MIN_BRUSH_SIZE = 1;
export const MAX_BRUSH_SIZE = 160;
export const MIN_OPACITY = 0.05;
export const MAX_OPACITY = 1;

export const MAX_PNG_EXPORT_SCALE = 4;
export const MAX_PNG_EXPORT_BYTES = 64 * 1024 * 1024;

export interface CanvasPreset {
  readonly id: string;
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

export const CANVAS_PRESETS: readonly CanvasPreset[] = [
  { id: 'hd-1080', label: '1920 x 1080 (Full HD)', width: 1920, height: 1080 },
  { id: 'hd-720', label: '1280 x 720 (HD)', width: 1280, height: 720 },
  { id: 'qhd-1440', label: '2560 x 1440 (QHD)', width: 2560, height: 1440 },
  { id: 'square-1080', label: '1080 x 1080 (Square)', width: 1080, height: 1080 },
  { id: 'a4-portrait', label: '2480 x 3508 (A4 300 DPI)', width: 2480, height: 3508 },
] as const;
