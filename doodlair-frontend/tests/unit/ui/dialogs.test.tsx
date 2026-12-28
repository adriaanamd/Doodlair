// @vitest-environment jsdom
import '../../setupUi.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NewCanvasDialog } from '../../../src/features/workspace/NewCanvasDialog.js';
import { DirtyPromptDialog } from '../../../src/features/workspace/DirtyPromptDialog.js';
import { RecoveryDialog } from '../../../src/features/recovery/RecoveryDialog.js';
import { ExportPngDialog } from '../../../src/features/workspace/ExportPngDialog.js';

describe('UI project, recovery, and export dialogs', () => {
  it('validates bounds in NewCanvasDialog and rejects oversized dimensions', () => {
    const onCreate = vi.fn();
    render(<NewCanvasDialog open={true} onClose={vi.fn()} onCreate={onCreate} />);

    fireEvent.change(screen.getByLabelText('Width (px)'), { target: { value: '9999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Canvas' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Width (px)'), { target: { value: '1280' } });
    fireEvent.change(screen.getByLabelText('Height (px)'), { target: { value: '720' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Canvas' }));
    expect(onCreate).toHaveBeenCalledWith({
      title: 'Untitled Sketch',
      width: 1280,
      height: 720,
      background: '#ffffff',
    });
  });

  it('supports save, discard, and cancel in DirtyPromptDialog', () => {
    const onSave = vi.fn();
    const onDiscard = vi.fn();
    render(
      <DirtyPromptDialog
        open={true}
        documentTitle="Draft"
        onSaveAndContinue={onSave}
        onDiscardAndContinue={onDiscard}
        onCancel={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save Project' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('lists recovery drafts and triggers restore and dismiss', () => {
    const onRestore = vi.fn();
    const onDismiss = vi.fn();
    render(
      <RecoveryDialog
        open={true}
        drafts={[
          {
            draftId: 'draft-1',
            documentId: 'doc-1',
            title: 'Recovered Art',
            savedAt: '2026-12-28T01:00:00.000Z',
            width: 1920,
            height: 1080,
            operationCount: 4,
          },
        ]}
        onRestore={onRestore}
        onDismiss={onDismiss}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(onRestore).toHaveBeenCalledWith('draft-1');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledWith('draft-1');
  });

  it('computes scaled PNG export dimensions in ExportPngDialog', () => {
    const onExport = vi.fn();
    render(
      <ExportPngDialog
        open={true}
        documentTitle="Portrait"
        width={1000}
        height={800}
        background="transparent"
        exporting={false}
        errorMessage={null}
        onExport={onExport}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Resolution Scale'), { target: { value: '2' } });
    expect(screen.getByText('2000 × 1600 px')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Export PNG' }));
    expect(onExport).toHaveBeenCalledWith({
      scale: 2,
      preserveTransparency: true,
      suggestedFileName: 'Portrait.png',
    });
  });
});
