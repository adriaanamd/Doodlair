// @vitest-environment jsdom
import '../../setupUi.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TopMenuBar } from '../../../src/features/workspace/TopMenuBar.js';
import { LeftToolShelf } from '../../../src/features/workspace/LeftToolShelf.js';
import { ToolPropertiesPanel } from '../../../src/features/workspace/ToolPropertiesPanel.js';
import { BottomStatusBar } from '../../../src/features/workspace/BottomStatusBar.js';

describe('UI workspace bars & tool panels', () => {
  it('renders TopMenuBar with dirty indicator and triggers File/Edit menu actions', () => {
    const onNew = vi.fn();
    const onUndo = vi.fn();
    render(
      <TopMenuBar
        documentTitle="Sketch"
        displayName="sketch.doodlair"
        dirty={true}
        canUndo={true}
        canRedo={false}
        theme="graphite"
        onNewDocument={onNew}
        onOpenDocument={vi.fn()}
        onSave={vi.fn()}
        onSaveAs={vi.fn()}
        onExportPng={vi.fn()}
        onUndo={onUndo}
        onRedo={vi.fn()}
        onClearCanvas={vi.fn()}
        onFitView={vi.fn()}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenCameraSetup={vi.fn()}
        onOpenCalibration={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenDiagnostics={vi.fn()}
        onOpenRecovery={vi.fn()}
        onOpenShortcuts={vi.fn()}
        onOpenAbout={vi.fn()}
        onMenuOpenChange={vi.fn()}
      />,
    );

    expect(screen.getByText('sketch.doodlair')).toBeInTheDocument();
    expect(screen.getByTitle('Unsaved changes')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'File' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /New Canvas/i }));
    expect(onNew).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Undo/i }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('switches tools via LeftToolShelf and updates brush properties', () => {
    const onSelectTool = vi.fn();
    const onColor = vi.fn();
    const onSize = vi.fn();
    const onOpacity = vi.fn();
    render(
      <>
        <LeftToolShelf
          activeTool="brush"
          canUndo={false}
          canRedo={false}
          onSelectTool={onSelectTool}
          onUndo={vi.fn()}
          onRedo={vi.fn()}
        />
        <ToolPropertiesPanel
          properties={{ tool: 'brush', color: '#1e293b', size: 8, opacity: 1 }}
          onChangeColor={onColor}
          onChangeSize={onSize}
          onChangeOpacity={onOpacity}
          onRequestClearCanvas={vi.fn()}
        />
        <BottomStatusBar
          gestureState="disabled"
          airPaused={false}
          zoom={1}
          canvasWidth={1920}
          canvasHeight={1080}
          onFitView={vi.fn()}
          onZoomIn={vi.fn()}
          onZoomOut={vi.fn()}
        />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Eraser/i }));
    expect(onSelectTool).toHaveBeenCalledWith('eraser');

    fireEvent.click(screen.getByRole('button', { name: 'Select color #22d3ee' }));
    expect(onColor).toHaveBeenCalledWith('#22d3ee');

    fireEvent.change(screen.getByLabelText('Brush size'), { target: { value: '24' } });
    expect(onSize).toHaveBeenCalledWith(24);

    fireEvent.change(screen.getByLabelText('Brush opacity'), { target: { value: '60' } });
    expect(onOpacity).toHaveBeenCalledWith(0.6);

    expect(screen.getByText('Mouse / Pen Mode')).toBeInTheDocument();
    expect(screen.getByText('1920 × 1080')).toBeInTheDocument();
  });
});
