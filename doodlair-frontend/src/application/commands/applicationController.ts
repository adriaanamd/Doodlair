import {
  DEFAULT_CALIBRATION_PROFILE,
  MAX_BRUSH_SIZE,
  MAX_OPACITY,
  MIN_BRUSH_SIZE,
  MIN_OPACITY,
  type CalibrationProfile,
  type CanvasBackground,
  type DoodlairDocumentV1,
  type StrokeOperation,
} from '../../shared/index.js';
import {
  AddStrokeCommand,
  ClearCanvasCommand,
  GestureStateMachine,
  HistoryStack,
  StrokeBuilder,
  clamp,
  createDocumentSession,
  createNewDocument,
  type DocumentSession,
  type GestureFrameResult,
  type GestureTrackingState,
  type HandLandmarkFrame,
} from '../../domain/index.js';
import { InputRouter } from '../input/inputRouter.js';
import {
  DEFAULT_TOOL_PROPERTIES,
  type ActiveTool,
  type AirCursorState,
  type InputSource,
  type PointerSample,
  type ToolProperties,
} from '../input/inputTypes.js';
import {
  DEFAULT_VIEWPORT_STATE,
  fitCanvasToViewport,
  panViewportBy,
  zoomAtScreenPoint,
  type ViewportState,
} from './viewportTransform.js';

export interface DiagnosticsSnapshot {
  readonly adapterMode: 'mediapipe-worker' | 'deterministic-replay' | 'none';
  readonly processedFps: number;
  readonly lastInferenceMs: number;
  readonly droppedFrames: number;
  readonly throttled: boolean;
  readonly renderFps: number;
}

export interface ApplicationSnapshot {
  readonly session: DocumentSession;
  readonly toolProperties: ToolProperties;
  readonly viewport: ViewportState;
  readonly activeStroke: StrokeOperation | null;
  readonly activeWriter: InputSource | null;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly gestureState: GestureTrackingState;
  readonly airPaused: boolean;
  readonly airCursor: AirCursorState | null;
  readonly modalSuspended: boolean;
  readonly diagnostics: DiagnosticsSnapshot;
}

export interface VisionDiagnosticsInput {
  readonly adapterMode: 'mediapipe-worker' | 'deterministic-replay';
  readonly processedFps: number;
  readonly lastInferenceMs: number;
  readonly droppedFrames: number;
  readonly throttled: boolean;
}

function createOperationId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export class ApplicationController {
  private session: DocumentSession;
  private readonly history = new HistoryStack();
  private readonly inputRouter = new InputRouter();
  private readonly gestureMachine: GestureStateMachine;

  private toolProperties: ToolProperties = { ...DEFAULT_TOOL_PROPERTIES };
  private viewport: ViewportState = { ...DEFAULT_VIEWPORT_STATE };
  private activeStrokeBuilder: StrokeBuilder | null = null;
  private airCursor: AirCursorState | null = null;
  private diagnostics: DiagnosticsSnapshot = {
    adapterMode: 'none',
    processedFps: 0,
    lastInferenceMs: 0,
    droppedFrames: 0,
    throttled: false,
    renderFps: 60,
  };

  private readonly listeners = new Set<(snapshot: ApplicationSnapshot) => void>();

  constructor(options?: {
    initialDocument?: DoodlairDocumentV1;
    calibration?: CalibrationProfile;
  }) {
    const doc =
      options?.initialDocument ??
      createNewDocument({ title: 'Untitled Sketch', width: 1920, height: 1080, background: '#ffffff' });
    this.session = createDocumentSession(doc);
    this.gestureMachine = new GestureStateMachine({
      profile: options?.calibration ?? DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: doc.canvas.width,
      canvasHeight: doc.canvas.height,
    });
  }

  subscribe(listener: (snapshot: ApplicationSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  getSnapshot(): ApplicationSnapshot {
    return {
      session: this.session,
      toolProperties: this.toolProperties,
      viewport: this.viewport,
      activeStroke: this.activeStrokeBuilder ? this.activeStrokeBuilder.build() : null,
      activeWriter: this.inputRouter.getActiveWriter(),
      canUndo: this.history.canUndo(),
      canRedo: this.history.canRedo(),
      gestureState: this.gestureMachine.getState(),
      airPaused: this.gestureMachine.isPaused(),
      airCursor: this.airCursor,
      modalSuspended: this.inputRouter.isModalSuspended(),
      diagnostics: this.diagnostics,
    };
  }

  newDocument(params: {
    title?: string;
    width: number;
    height: number;
    background?: CanvasBackground;
  }): void {
    this.cancelActiveStroke();
    const doc = createNewDocument(params);
    this.session = createDocumentSession(doc);
    this.history.clear();
    this.gestureMachine.updateCanvasSize(doc.canvas.width, doc.canvas.height);
    this.emit();
  }

  openDocument(
    document: DoodlairDocumentV1,
    meta: { fileToken: string | null; displayName: string; dirty?: boolean },
  ): void {
    this.cancelActiveStroke();
    this.session = createDocumentSession(document, {
      fileToken: meta.fileToken,
      displayName: meta.displayName,
      dirty: meta.dirty ?? false,
      lastSavedAt: meta.dirty ? null : new Date().toISOString(),
    });
    this.history.clear();
    this.gestureMachine.updateCanvasSize(document.canvas.width, document.canvas.height);
    this.emit();
  }

  markSaved(fileToken: string, displayName: string, savedAt: string): void {
    this.session = {
      ...this.session,
      fileToken,
      displayName,
      dirty: false,
      lastSavedAt: savedAt,
    };
    this.emit();
  }

  setTool(tool: ActiveTool): void {
    if (this.toolProperties.tool === tool) return;
    this.cancelActiveStroke();
    this.toolProperties = { ...this.toolProperties, tool };
    this.emit();
  }

  setColor(color: string): void {
    this.toolProperties = { ...this.toolProperties, color };
    this.emit();
  }

  setBrushSize(size: number): void {
    this.toolProperties = {
      ...this.toolProperties,
      size: clamp(Math.round(size), MIN_BRUSH_SIZE, MAX_BRUSH_SIZE),
    };
    this.emit();
  }

  setOpacity(opacity: number): void {
    this.toolProperties = {
      ...this.toolProperties,
      opacity: Number(clamp(opacity, MIN_OPACITY, MAX_OPACITY).toFixed(2)),
    };
    this.emit();
  }

  setViewport(viewport: ViewportState): void {
    this.viewport = viewport;
    this.emit();
  }

  zoomAt(targetZoom: number, anchorScreen = { x: 400, y: 300 }): void {
    this.viewport = zoomAtScreenPoint(this.viewport, targetZoom, anchorScreen);
    this.emit();
  }

  panBy(dx: number, dy: number): void {
    this.viewport = panViewportBy(this.viewport, dx, dy);
    this.emit();
  }

  fitToViewport(viewportWidth: number, viewportHeight: number): void {
    const { width, height } = this.session.document.canvas;
    this.viewport = fitCanvasToViewport(width, height, viewportWidth, viewportHeight);
    this.emit();
  }

  setModalSuspended(suspended: boolean): void {
    const interrupted = this.inputRouter.setModalSuspended(suspended);
    if (interrupted !== null && this.activeStrokeBuilder) {
      this.commitActiveStroke();
    }
    this.emit();
  }

  updateCalibration(profile: CalibrationProfile): void {
    this.gestureMachine.updateCalibration(profile);
  }

  enableGestureTracking(): number {
    const token = this.gestureMachine.enable();
    this.airCursor = null;
    this.emit();
    return token;
  }

  markGestureReady(): void {
    this.gestureMachine.markReady();
    this.emit();
  }

  markGestureError(): void {
    if (this.inputRouter.getActiveWriter() === 'air') {
      this.commitActiveStroke();
      this.inputRouter.endStroke('air');
    }
    this.gestureMachine.markError();
    this.airCursor = null;
    this.emit();
  }

  disableGestureTracking(): void {
    const events = this.gestureMachine.disable(performance.now());
    if (events.some((e) => e.type === 'stroke-end') && this.inputRouter.getActiveWriter() === 'air') {
      this.commitActiveStroke();
      this.inputRouter.endStroke('air');
    }
    this.airCursor = null;
    this.emit();
  }

  toggleAirPaused(): boolean {
    const nextPaused = !this.gestureMachine.isPaused();
    const events = this.gestureMachine.setPaused(nextPaused, performance.now());
    if (events.some((e) => e.type === 'stroke-end') && this.inputRouter.getActiveWriter() === 'air') {
      this.commitActiveStroke();
      this.inputRouter.endStroke('air');
    }
    this.emit();
    return nextPaused;
  }

  updateRenderFps(renderFps: number): void {
    this.diagnostics = { ...this.diagnostics, renderFps: Math.round(renderFps) };
    this.emit();
  }

  handlePointerDown(sample: PointerSample): boolean {
    if (this.toolProperties.tool !== 'brush' && this.toolProperties.tool !== 'eraser') {
      return false;
    }
    if (!this.inputRouter.beginStroke(sample.source)) {
      return false;
    }
    this.activeStrokeBuilder = new StrokeBuilder({
      id: createOperationId('stroke'),
      tool: this.toolProperties.tool,
      style: {
        color: this.toolProperties.color,
        size: this.toolProperties.size,
        opacity: this.toolProperties.opacity,
      },
      initialPoint: {
        x: sample.canvasPoint.x,
        y: sample.canvasPoint.y,
        pressure: sample.source === 'pen' ? sample.pressure : undefined,
        t: sample.timestampMs,
      },
    });
    this.emit();
    return true;
  }

  handlePointerMove(sample: PointerSample): boolean {
    if (!this.inputRouter.canUpdateStroke(sample.source) || !this.activeStrokeBuilder) {
      return false;
    }
    const added = this.activeStrokeBuilder.addPoint({
      x: sample.canvasPoint.x,
      y: sample.canvasPoint.y,
      pressure: sample.source === 'pen' ? sample.pressure : undefined,
      t: sample.timestampMs,
    });
    if (added) {
      this.emit();
    }
    return added;
  }

  handlePointerUp(source: 'mouse' | 'pen'): boolean {
    if (!this.inputRouter.endStroke(source)) {
      return false;
    }
    this.commitActiveStroke();
    this.emit();
    return true;
  }

  handlePointerCancel(source: 'mouse' | 'pen'): void {
    if (this.inputRouter.endStroke(source)) {
      this.commitActiveStroke();
      this.emit();
    }
  }

  processGestureFrame(
    frame: HandLandmarkFrame,
    visionDiagnostics?: VisionDiagnosticsInput,
  ): GestureFrameResult {
    if (visionDiagnostics) {
      this.diagnostics = {
        ...this.diagnostics,
        adapterMode: visionDiagnostics.adapterMode,
        processedFps: visionDiagnostics.processedFps,
        lastInferenceMs: visionDiagnostics.lastInferenceMs,
        droppedFrames: visionDiagnostics.droppedFrames,
        throttled: visionDiagnostics.throttled,
      };
    }

    const result = this.gestureMachine.processFrame(frame);

    if (result.pointer) {
      this.airCursor = {
        x: result.pointer.x,
        y: result.pointer.y,
        outOfBounds: result.outOfBounds,
        armingProgress: result.armingProgress,
      };
    } else if (result.state === 'lost' || result.state === 'searching' || result.state === 'disabled') {
      this.airCursor = null;
    }

    const strokeTool = this.toolProperties.tool === 'eraser' ? 'eraser' : 'brush';

    for (const ev of result.events) {
      if (ev.type === 'stroke-begin') {
        if (this.inputRouter.beginStroke('air')) {
          this.activeStrokeBuilder = new StrokeBuilder({
            id: createOperationId('air-stroke'),
            tool: strokeTool,
            style: {
              color: this.toolProperties.color,
              size: this.toolProperties.size,
              opacity: this.toolProperties.opacity,
            },
            initialPoint: {
              x: ev.canvasPoint.x,
              y: ev.canvasPoint.y,
              t: ev.timestampMs,
            },
          });
        }
      } else if (ev.type === 'stroke-move') {
        if (this.inputRouter.canUpdateStroke('air') && this.activeStrokeBuilder) {
          this.activeStrokeBuilder.addPoint({
            x: ev.canvasPoint.x,
            y: ev.canvasPoint.y,
            t: ev.timestampMs,
          });
        }
      } else if (ev.type === 'stroke-end') {
        if (this.inputRouter.endStroke('air')) {
          this.commitActiveStroke();
        }
      }
    }

    this.emit();
    return result;
  }

  private commitActiveStroke(): void {
    if (!this.activeStrokeBuilder) return;
    const operation = this.activeStrokeBuilder.build();
    this.activeStrokeBuilder = null;
    const nextDoc = this.history.execute(this.session.document, new AddStrokeCommand(operation));
    this.session = {
      ...this.session,
      document: nextDoc,
      dirty: true,
    };
  }

  private cancelActiveStroke(): void {
    this.inputRouter.forceReleaseAll();
    if (this.activeStrokeBuilder) {
      this.commitActiveStroke();
    }
  }

  undo(): boolean {
    this.cancelActiveStroke();
    const res = this.history.undo(this.session.document);
    if (!res.undone) return false;
    this.session = {
      ...this.session,
      document: res.document,
      dirty: true,
    };
    this.emit();
    return true;
  }

  redo(): boolean {
    this.cancelActiveStroke();
    const res = this.history.redo(this.session.document);
    if (!res.redone) return false;
    this.session = {
      ...this.session,
      document: res.document,
      dirty: true,
    };
    this.emit();
    return true;
  }

  clearCanvas(): void {
    this.cancelActiveStroke();
    if (this.session.document.operations.length === 0) return;
    const nextDoc = this.history.execute(
      this.session.document,
      new ClearCanvasCommand(createOperationId('clear')),
    );
    this.session = {
      ...this.session,
      document: nextDoc,
      dirty: true,
    };
    this.emit();
  }
}
