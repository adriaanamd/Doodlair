export type ActiveDialog =
  | 'none'
  | 'welcome'
  | 'new-canvas'
  | 'camera-setup'
  | 'calibration'
  | 'export-png'
  | 'recovery'
  | 'settings'
  | 'diagnostics'
  | 'shortcuts'
  | 'about'
  | 'clear-confirm';

export type PendingDirtyAction =
  { type: 'new-canvas' } | { type: 'open-project' } | { type: 'restore-draft'; draftId: string };
