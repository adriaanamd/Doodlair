import React, { useEffect, useRef } from 'react';
import {
  screenToCanvas,
  type ApplicationController,
  type ApplicationSnapshot,
} from '../../application/index.js';
import { Canvas2DRenderer } from '../../rendering/index.js';

export interface CanvasViewportProps {
  readonly controller: ApplicationController;
  readonly snapshot: ApplicationSnapshot;
  readonly theme: 'graphite' | 'light';
  readonly onViewportSizeChange: (width: number, height: number) => void;
}

export const CanvasViewport: React.FC<CanvasViewportProps> = ({
  controller,
  snapshot,
  theme,
  onViewportSizeChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Canvas2DRenderer | null>(null);

  const panDragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const latestSceneRef = useRef({ snapshot, theme });
  latestSceneRef.current = { snapshot, theme };

  useEffect(() => {
    if (!rendererRef.current) {
      rendererRef.current = new Canvas2DRenderer();
    }
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const renderNow = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const { snapshot: s, theme: t } = latestSceneRef.current;
      rendererRef.current?.render(canvas, rect.width, rect.height, window.devicePixelRatio || 1, {
        document: s.session.document,
        viewport: s.viewport,
        activeStroke: s.activeStroke,
        airCursor: s.airCursor,
        gestureState: s.gestureState,
        theme: t,
      });
    };

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      onViewportSizeChange(width, height);
      renderNow();
    });
    observer.observe(container);

    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      onViewportSizeChange(rect.width, rect.height);
    }

    const frameId = requestAnimationFrame(renderNow);
    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [onViewportSizeChange]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !rendererRef.current) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const id = requestAnimationFrame(() => {
      rendererRef.current?.render(canvas, rect.width, rect.height, window.devicePixelRatio || 1, {
        document: snapshot.session.document,
        viewport: snapshot.viewport,
        activeStroke: snapshot.activeStroke,
        airCursor: snapshot.airCursor,
        gestureState: snapshot.gestureState,
        theme,
      });
    });
    return () => cancelAnimationFrame(id);
  }, [snapshot, theme]);

  const toLocalScreenPoint = (e: React.PointerEvent<HTMLCanvasElement> | React.WheelEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenPt = toLocalScreenPoint(e);
    if (snapshot.toolProperties.tool === 'hand' || e.button === 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      panDragRef.current = { active: true, lastX: screenPt.x, lastY: screenPt.y };
      return;
    }

    if (snapshot.toolProperties.tool === 'zoom' && e.button === 0) {
      const factor = e.altKey ? 0.8 : 1.25;
      controller.zoomAt(snapshot.viewport.zoom * factor, screenPt);
      return;
    }

    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvasPoint = screenToCanvas(screenPt, snapshot.viewport);
    const source = e.pointerType === 'pen' ? 'pen' : 'mouse';
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : undefined;

    controller.handlePointerDown({
      source,
      canvasPoint,
      pressure,
      timestampMs: e.timeStamp,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenPt = toLocalScreenPoint(e);
    if (panDragRef.current.active) {
      const dx = screenPt.x - panDragRef.current.lastX;
      const dy = screenPt.y - panDragRef.current.lastY;
      panDragRef.current.lastX = screenPt.x;
      panDragRef.current.lastY = screenPt.y;
      controller.panBy(dx, dy);
      return;
    }

    if (e.buttons === 0) return;
    const canvasPoint = screenToCanvas(screenPt, snapshot.viewport);
    const source = e.pointerType === 'pen' ? 'pen' : 'mouse';
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : undefined;

    controller.handlePointerMove({
      source,
      canvasPoint,
      pressure,
      timestampMs: e.timeStamp,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panDragRef.current.active) {
      panDragRef.current.active = false;
      return;
    }
    const source = e.pointerType === 'pen' ? 'pen' : 'mouse';
    controller.handlePointerUp(source);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    panDragRef.current.active = false;
    const source = e.pointerType === 'pen' ? 'pen' : 'mouse';
    controller.handlePointerCancel(source);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const screenPt = toLocalScreenPoint(e);
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const scaleFactor = e.deltaY < 0 ? 1.1 : 0.9;
      controller.zoomAt(snapshot.viewport.zoom * scaleFactor, screenPt);
    }
  };

  const cursorStyle =
    snapshot.toolProperties.tool === 'hand'
      ? 'grab'
      : snapshot.toolProperties.tool === 'zoom'
        ? 'zoom-in'
        : 'crosshair';

  return (
    <div ref={containerRef} className="canvas-stage">
      <canvas
        ref={canvasRef}
        className="canvas-element"
        data-testid="doodlair-canvas"
        aria-label="Drawing canvas"
        style={{ cursor: cursorStyle }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
      />
    </div>
  );
};
