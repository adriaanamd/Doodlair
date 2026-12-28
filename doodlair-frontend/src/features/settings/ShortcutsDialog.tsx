import React from 'react';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface ShortcutsDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

const SHORTCUT_GROUPS: readonly { group: string; items: readonly [string, string][] }[] = [
  {
    group: 'Tools & Air Mode',
    items: [
      ['B', 'Brush tool'],
      ['E', 'Eraser tool'],
      ['H', 'Hand pan tool'],
      ['Z', 'Zoom tool'],
      ['[ / ]', 'Decrease / increase brush size'],
      ['P', 'Pause / resume air drawing'],
    ],
  },
  {
    group: 'Document & History',
    items: [
      ['Ctrl+N', 'New canvas'],
      ['Ctrl+O', 'Open .doodlair project'],
      ['Ctrl+S', 'Save project'],
      ['Ctrl+Shift+S', 'Save project as'],
      ['Ctrl+E', 'Export PNG'],
      ['Ctrl+Z', 'Undo'],
      ['Ctrl+Y / Ctrl+Shift+Z', 'Redo'],
    ],
  },
  {
    group: 'Viewport',
    items: [
      ['Ctrl+0', 'Fit canvas to window'],
      ['Ctrl+= / Ctrl+-', 'Zoom in / zoom out'],
      ['Mouse Wheel', 'Zoom at cursor'],
    ],
  },
];

export const ShortcutsDialog: React.FC<ShortcutsDialogProps> = ({ open, onClose }) => {
  return (
    <ModalDialog
      open={open}
      title="Keyboard Shortcuts"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Close
        </button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {SHORTCUT_GROUPS.map((section) => (
          <div key={section.group}>
            <h3 className="section-heading" style={{ marginBottom: 6 }}>
              {section.group}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {section.items.map(([keys, desc]) => (
                <div
                  key={keys}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '5px 8px',
                    borderRadius: 6,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span>{desc}</span>
                  <kbd className="mono-num" style={{ color: 'var(--accent-primary)', fontSize: 12 }}>
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </ModalDialog>
  );
};
