export type ShortcutAction =
  | 'tool:brush'
  | 'tool:eraser'
  | 'tool:hand'
  | 'tool:zoom'
  | 'edit:undo'
  | 'edit:redo'
  | 'file:new'
  | 'file:open'
  | 'file:save'
  | 'file:saveAs'
  | 'file:exportPng'
  | 'view:fit'
  | 'view:zoomIn'
  | 'view:zoomOut'
  | 'air:togglePause'
  | 'brush:decrease'
  | 'brush:increase';

export interface KeyboardEventLike {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
}

export function matchShortcutAction(event: KeyboardEventLike): ShortcutAction | null {
  const mod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();

  if (mod && !event.altKey) {
    if (key === 'z' && event.shiftKey) return 'edit:redo';
    if (key === 'z') return 'edit:undo';
    if (key === 'y') return 'edit:redo';
    if (key === 'n') return 'file:new';
    if (key === 'o') return 'file:open';
    if (key === 's' && event.shiftKey) return 'file:saveAs';
    if (key === 's') return 'file:save';
    if (key === 'e') return 'file:exportPng';
    if (key === '0') return 'view:fit';
    if (key === '=' || key === '+') return 'view:zoomIn';
    if (key === '-') return 'view:zoomOut';
    return null;
  }

  if (event.altKey || mod) return null;

  switch (key) {
    case 'b':
      return 'tool:brush';
    case 'e':
      return 'tool:eraser';
    case 'h':
      return 'tool:hand';
    case 'z':
      return 'tool:zoom';
    case 'p':
      return 'air:togglePause';
    case '[':
      return 'brush:decrease';
    case ']':
      return 'brush:increase';
    default:
      return null;
  }
}
