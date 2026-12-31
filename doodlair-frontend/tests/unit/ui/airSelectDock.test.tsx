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

  it('selects a target after the air cursor dwells over it', () => {
    let now = 100;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const onSelectColor = vi.fn();
    const onSelectTool = vi.fn();
    const { rerender } = render(
      <AirSelectDock
        visible={true}
        cursorStagePoint={{ x: 400, y: 250 }}
        activeTool="brush"
        activeColor="#1e293b"
        onSelectColor={onSelectColor}
        onSelectTool={onSelectTool}
      />,
    );

    const dock = screen.getByTestId('air-select-dock');
    const stage = dock.parentElement;
    if (!stage) throw new Error('Air selection dock must be inside the canvas stage');
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 800,
      bottom: 600,
      width: 800,
      height: 600,
      toJSON: () => ({}),
    } as DOMRect);

    const colorButton = screen.getByRole('button', { name: 'Air color #22d3ee' });
    vi.spyOn(colorButton, 'getBoundingClientRect').mockReturnValue({
      x: 390,
      y: 240,
      left: 390,
      top: 240,
      right: 410,
      bottom: 260,
      width: 20,
      height: 20,
      toJSON: () => ({}),
    } as DOMRect);

    rerender(
      <AirSelectDock
        visible={true}
        cursorStagePoint={{ x: 400, y: 250 }}
        activeTool="brush"
        activeColor="#1e293b"
        onSelectColor={onSelectColor}
        onSelectTool={onSelectTool}
      />,
    );

    now += 400;
    rerender(
      <AirSelectDock
        visible={true}
        cursorStagePoint={{ x: 400, y: 250 }}
        activeTool="brush"
        activeColor="#1e293b"
        onSelectColor={onSelectColor}
        onSelectTool={onSelectTool}
      />,
    );

    expect(onSelectColor).toHaveBeenCalledWith('#22d3ee');
    expect(onSelectTool).toHaveBeenCalledWith('brush');
    vi.restoreAllMocks();
  });
});
