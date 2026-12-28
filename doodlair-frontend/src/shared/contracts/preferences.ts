import { z } from 'zod';
import { MAX_RECENT_PROJECTS } from '../limits.js';

export const ThemeModeSchema = z.enum(['graphite', 'light']);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const GestureModeSchema = z.enum(['finger-board', 'pinch']);
export type GestureMode = z.infer<typeof GestureModeSchema>;

export const DominantHandSchema = z.enum(['right', 'left']);
export type DominantHand = z.infer<typeof DominantHandSchema>;

export const CalibrationBoundsSchema = z
  .object({
    minX: z.number().finite().min(0).max(0.95),
    maxX: z.number().finite().min(0.05).max(1),
    minY: z.number().finite().min(0).max(0.95),
    maxY: z.number().finite().min(0.05).max(1),
  })
  .refine((b) => b.maxX - b.minX >= 0.1 && b.maxY - b.minY >= 0.1, {
    message: 'Calibration reach bounds must span at least 10% of camera frame',
  });

export type CalibrationBounds = z.infer<typeof CalibrationBoundsSchema>;

export const CalibrationProfileSchema = z
  .object({
    dominantHand: DominantHandSchema,
    mirrored: z.boolean(),
    bounds: CalibrationBoundsSchema,
    pinchEngageRatio: z.number().finite().min(0.08).max(0.75),
    pinchReleaseRatio: z.number().finite().min(0.12).max(0.95),
    armingDurationMs: z.number().int().min(20).max(400),
    smoothingFactor: z.number().finite().min(0.05).max(1),
    calibratedAt: z.string().nullable(),
  })
  .refine((p) => p.pinchReleaseRatio > p.pinchEngageRatio + 0.03, {
    message: 'Release threshold must exceed engage threshold with hysteresis margin',
  });

export type CalibrationProfile = z.infer<typeof CalibrationProfileSchema>;

export const RecentProjectEntrySchema = z.object({
  documentId: z.string().min(1).max(128),
  title: z.string().min(1).max(160),
  displayName: z.string().min(1).max(255),
  openedAt: z.string().min(1).max(64),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export type RecentProjectEntry = z.infer<typeof RecentProjectEntrySchema>;

export const UserPreferencesSchema = z.object({
  theme: ThemeModeSchema,
  preferredCameraId: z.string().max(256).nullable(),
  showCameraPreview: z.boolean(),
  cameraAsCanvas: z.boolean(),
  gestureMode: GestureModeSchema,
  enableDiagnostics: z.boolean(),
  adaptiveFrameRate: z.boolean(),
  calibration: CalibrationProfileSchema,
  recentProjects: z.array(RecentProjectEntrySchema).max(MAX_RECENT_PROJECTS),
});

export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const DEFAULT_CALIBRATION_PROFILE: CalibrationProfile = {
  dominantHand: 'right',
  mirrored: true,
  bounds: {
    minX: 0.15,
    maxX: 0.85,
    minY: 0.15,
    maxY: 0.85,
  },
  pinchEngageRatio: 0.32,
  pinchReleaseRatio: 0.46,
  armingDurationMs: 75,
  smoothingFactor: 0.45,
  calibratedAt: null,
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'graphite',
  preferredCameraId: null,
  showCameraPreview: true,
  cameraAsCanvas: true,
  gestureMode: 'finger-board',
  enableDiagnostics: false,
  adaptiveFrameRate: true,
  calibration: DEFAULT_CALIBRATION_PROFILE,
  recentProjects: [],
};

export function parsePreferencesWithFallback(raw: unknown): {
  preferences: UserPreferences;
  recoveredFromInvalid: boolean;
} {
  const full = UserPreferencesSchema.safeParse(raw);
  if (full.success) {
    return { preferences: full.data, recoveredFromInvalid: false };
  }

  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { preferences: structuredClone(DEFAULT_PREFERENCES), recoveredFromInvalid: true };
  }

  const record = raw as Record<string, unknown>;
  const theme = ThemeModeSchema.safeParse(record['theme']);
  const preferredCameraId = z.string().max(256).nullable().safeParse(record['preferredCameraId']);
  const showCameraPreview = z.boolean().safeParse(record['showCameraPreview']);
  const cameraAsCanvas = z.boolean().safeParse(record['cameraAsCanvas']);
  const gestureMode = GestureModeSchema.safeParse(record['gestureMode']);
  const enableDiagnostics = z.boolean().safeParse(record['enableDiagnostics']);
  const adaptiveFrameRate = z.boolean().safeParse(record['adaptiveFrameRate']);
  const calibration = CalibrationProfileSchema.safeParse(record['calibration']);
  const recentProjects = z
    .array(RecentProjectEntrySchema)
    .max(MAX_RECENT_PROJECTS)
    .safeParse(record['recentProjects']);

  return {
    preferences: {
      theme: theme.success ? theme.data : DEFAULT_PREFERENCES.theme,
      preferredCameraId: preferredCameraId.success
        ? preferredCameraId.data
        : DEFAULT_PREFERENCES.preferredCameraId,
      showCameraPreview: showCameraPreview.success
        ? showCameraPreview.data
        : DEFAULT_PREFERENCES.showCameraPreview,
      cameraAsCanvas: cameraAsCanvas.success
        ? cameraAsCanvas.data
        : DEFAULT_PREFERENCES.cameraAsCanvas,
      gestureMode: gestureMode.success ? gestureMode.data : DEFAULT_PREFERENCES.gestureMode,
      enableDiagnostics: enableDiagnostics.success
        ? enableDiagnostics.data
        : DEFAULT_PREFERENCES.enableDiagnostics,
      adaptiveFrameRate: adaptiveFrameRate.success
        ? adaptiveFrameRate.data
        : DEFAULT_PREFERENCES.adaptiveFrameRate,
      calibration: calibration.success
        ? calibration.data
        : structuredClone(DEFAULT_CALIBRATION_PROFILE),
      recentProjects: recentProjects.success ? recentProjects.data : [],
    },
    recoveredFromInvalid: true,
  };
}
