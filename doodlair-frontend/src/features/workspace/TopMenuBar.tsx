import React, { useEffect, useRef, useState } from 'react';

export interface TopMenuBarProps {
  readonly documentTitle: string;
  readonly displayName: string;
  readonly dirty: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly theme: 'graphite' | 'light';
  readonly onNewDocument: () => void;
  readonly onOpenDocument: () => void;
  readonly onSave: () => void;
  readonly onSaveAs: () => void;
  readonly onExportPng: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onClearCanvas: () => void;
  readonly onFitView: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onToggleTheme: () => void;
  readonly onOpenCameraSetup: () => void;
  readonly onOpenCalibration: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenDiagnostics: () => void;
  readonly onOpenRecovery: () => void;
  readonly onOpenShortcuts: () => void;
  readonly onOpenAbout: () => void;
  readonly onMenuOpenChange: (open: boolean) => void;
}

type MenuKey = 'file' | 'edit' | 'view' | 'tools' | 'help' | null;

export const TopMenuBar: React.FC<TopMenuBarProps> = (props) => {
  const { onMenuOpenChange } = props;
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const barRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onMenuOpenChange(openMenu !== null);
  }, [openMenu, onMenuOpenChange]);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openMenu]);

  const runAndClose = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const toggleMenu = (key: Exclude<MenuKey, null>) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  return (
    <header ref={barRef} className="top-menubar" role="banner">
      <div className="menubar-left">
        <div className="brand-mark">
          <span className="brand-dot" aria-hidden="true" />
          <span>Doodlair</span>
        </div>

        <nav className="menu-group" aria-label="Application menu">
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="menu-trigger"
              aria-expanded={openMenu === 'file'}
              onClick={() => toggleMenu('file')}
            >
              File
            </button>
            {openMenu === 'file' ? (
              <div className="menu-dropdown" role="menu">
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onNewDocument)}>
                  <span>New Canvas…</span>
                  <span className="menu-shortcut mono-num">Ctrl+N</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenDocument)}>
                  <span>Open…</span>
                  <span className="menu-shortcut mono-num">Ctrl+O</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenRecovery)}>
                  <span>Recover Drafts…</span>
                </button>
                <div className="menu-divider" />
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onSave)}>
                  <span>Save</span>
                  <span className="menu-shortcut mono-num">Ctrl+S</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onSaveAs)}>
                  <span>Save As…</span>
                  <span className="menu-shortcut mono-num">Ctrl+Shift+S</span>
                </button>
                <div className="menu-divider" />
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onExportPng)}>
                  <span>Export PNG…</span>
                  <span className="menu-shortcut mono-num">Ctrl+E</span>
                </button>
              </div>
            ) : null}
          </div>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="menu-trigger"
              aria-expanded={openMenu === 'edit'}
              onClick={() => toggleMenu('edit')}
            >
              Edit
            </button>
            {openMenu === 'edit' ? (
              <div className="menu-dropdown" role="menu">
                <button
                  type="button"
                  className="menu-item"
                  role="menuitem"
                  disabled={!props.canUndo}
                  onClick={() => runAndClose(props.onUndo)}
                >
                  <span>Undo</span>
                  <span className="menu-shortcut mono-num">Ctrl+Z</span>
                </button>
                <button
                  type="button"
                  className="menu-item"
                  role="menuitem"
                  disabled={!props.canRedo}
                  onClick={() => runAndClose(props.onRedo)}
                >
                  <span>Redo</span>
                  <span className="menu-shortcut mono-num">Ctrl+Y</span>
                </button>
                <div className="menu-divider" />
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onClearCanvas)}>
                  <span>Clear Canvas…</span>
                </button>
              </div>
            ) : null}
          </div>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="menu-trigger"
              aria-expanded={openMenu === 'view'}
              onClick={() => toggleMenu('view')}
            >
              View
            </button>
            {openMenu === 'view' ? (
              <div className="menu-dropdown" role="menu">
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onFitView)}>
                  <span>Fit to Window</span>
                  <span className="menu-shortcut mono-num">Ctrl+0</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onZoomIn)}>
                  <span>Zoom In</span>
                  <span className="menu-shortcut mono-num">Ctrl+=</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onZoomOut)}>
                  <span>Zoom Out</span>
                  <span className="menu-shortcut mono-num">Ctrl+-</span>
                </button>
                <div className="menu-divider" />
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onToggleTheme)}>
                  <span>Switch to {props.theme === 'graphite' ? 'Light' : 'Graphite'} Theme</span>
                </button>
              </div>
            ) : null}
          </div>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="menu-trigger"
              aria-expanded={openMenu === 'tools'}
              onClick={() => toggleMenu('tools')}
            >
              Tools
            </button>
            {openMenu === 'tools' ? (
              <div className="menu-dropdown" role="menu">
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenCameraSetup)}>
                  <span>Camera Setup…</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenCalibration)}>
                  <span>Calibrate Gestures…</span>
                </button>
                <div className="menu-divider" />
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenSettings)}>
                  <span>Settings…</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenDiagnostics)}>
                  <span>Diagnostics…</span>
                </button>
              </div>
            ) : null}
          </div>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="menu-trigger"
              aria-expanded={openMenu === 'help'}
              onClick={() => toggleMenu('help')}
            >
              Help
            </button>
            {openMenu === 'help' ? (
              <div className="menu-dropdown" role="menu">
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenShortcuts)}>
                  <span>Keyboard Shortcuts…</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => runAndClose(props.onOpenAbout)}>
                  <span>About Doodlair</span>
                </button>
              </div>
            ) : null}
          </div>
        </nav>
      </div>

      <div className="menubar-center" aria-label="Active document">
        <span>{props.displayName || props.documentTitle}</span>
        {props.dirty ? (
          <span className="dirty-badge" title="Unsaved changes">
            *
          </span>
        ) : null}
      </div>

      <div className="menubar-right">
        <button type="button" className="btn btn-sm" onClick={props.onSave}>
          Save
        </button>
        <button type="button" className="btn btn-sm btn-primary" onClick={props.onExportPng}>
          Export PNG
        </button>
      </div>
    </header>
  );
};
