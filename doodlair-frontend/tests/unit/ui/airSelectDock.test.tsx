// @vitest-environment jsdom
import '../../setupUi.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AirSelectDock } from '../../../src/features/workspace/AirSelectDock.js';

describe('UI AirSelectDock (2-finger select mode)', () => {
  it('renders color swatches, Eraser, Hand, and Brush targets and selects on click', () => {
    const onSelectColor = vi.fn();
    const onSelectTool = vi.fn();
    render(
      <AirSelectDock
        visible={true}
        cursorStagePoint={null}
        activeTool="brush"
        activeColor="#1e293b"
        onSelectColor={onSelectColor}
        onSelectTool={onSelectTool}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Air color #22d3ee' }));
    expect(onSelectColor).toHaveBeenCalledWith('#22d3ee');
    expect(onSelectTool).toHaveBeenCalledWith('brush');

    fireEvent.click(screen.getByRole('button', { name: 'Eraser' }));
    expect(onSelectTool).toHaveBeenCalledWith('eraser');

    fireEvent.click(screen.getByRole('button', { name: 'Hand' }));
    expect(onSelectTool).toHaveBeenCalledWith('hand');
  });
});
