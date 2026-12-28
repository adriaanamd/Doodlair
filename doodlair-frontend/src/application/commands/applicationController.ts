import {
  DEFAULT_CALIBRATION_PROFILE,
  MAX_BRUSH_SIZE,
  MAX_OPACITY,
  MIN_BRUSH_SIZE,
  MIN_OPACITY,
  type CalibrationProfile,
  type CanvasBackground,
  type DoodlairDocumentV1,
  type GestureMode,
  type StrokeOperation,
} from '../../shared/index.js';
import {
  AddStrokeCommand,
  ClearCanvasCommand,
  FingerBoardStateMachine,
  GestureStateMachine,
  HistoryStack,
  StrokeBuilder,
  clamp,
  createDocumentSession,
  createNewDocument,
  type AirSubMode,
  type DocumentSession,
  type GestureFrameResult,
  type GestureTrackingState,
  type HandLandmarkFrame,
  type Point2D,
  type SaveHandTarget,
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
  readonly gestureMode: GestureMode;
  readonly gestureState: GestureTrackingState;
  readonly airSubMode: AirSubMode;
  readonly airPaused: boolean;
  readonly airCursor: AirCursorState | null;
  readonly airSaveTarget: SaveHandTarget | null;
  readonly airSaveProgress: number;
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
  private readonly pinchMachine: GestureStateMachine;
  private readonly fingerBoardMachine: FingerBoardStateMachine;
  private gestureMode: GestureMode;

  private toolProperties: ToolProperties = { ...DEFAULT_TOOL_PROPERTIES };
  private viewport: ViewportState = { ...DEFAULT_VIEWPORT_STATE };
  private activeStrokeBuilder: StrokeBuilder | null = null;
  private lastAirPanPoint: Point2D | null = null;
  private airCursor: AirCursorState | null = null;
  private airSubMode: AirSubMode = 'neutral';
  private airSaveTarget: SaveHandTarget | null = null;
  private airSaveProgress = 0;

  private diagnostics: DiagnosticsSnapshot = {
    adapterMode: 'none',
    processedFps: 0,
    lastInferenceMs: 0,
    droppedFrames: 0,
    throttled: false,
    renderFps: 60,
  };

  private readonly listeners = new Set<(snapshot: ApplicationSnapshot) => void>();
  private readonly saveGestureListeners = new Set<(target: SaveHandTarget) => void>();

  constructor(options?: {
    initialDocument?: DoodlairDocumentV1;
    calibration?: CalibrationProfile;
    gestureMode?: GestureMode;
  }) {
    const doc =
      options?.initialDocument ??
      createNewDocument({ title: 'Untitled Sketch', width: 1920, height: 1080, background: '#ffffff' });
    this.session = createDocumentSession(doc);
    this.gestureMode = options?.gestureMode ?? 'finger-board';

    const calibration = options?.calibration ?? DEFAULT_CALIBRATION_PROFILE;
    this.pinchMachine = new GestureStateMachine({
      profile: calibration,
      canvasWidth: doc.canvas.width,
      canvasHeight: doc.canvas.height,
    });
    this.fingerBoardMachine = new FingerBoardStateMachine({
      profile: calibration,
      canvasWidth: doc.canvas.width,
      canvasHeight: doc.canvas.height,
    });
  }

  private getActiveGestureMachine(): GestureStateMachine | FingerBoardStateMachine {
    return this.gestureMode === 'finger-board' ? this.fingerBoardMachine : this.pinchMachine;
  }

  subscribe(listener: (snapshot: ApplicationSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onSaveGesture(listener: (target: SaveHandTarget) => void): () => void {
    this.saveGestureListeners.add(listener);
    return () => this.saveGestureListeners.delete(listener);
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  getSnapshot(): ApplicationSnapshot {
    const machine = this.getActiveGestureMachine();
    return {
      session: this.session,
      toolProperties: this.toolProperties,
      viewport: this.viewport,
      activeStroke: this.activeStrokeBuilder ? this.activeStrokeBuilder.build() : null,
      activeWriter: this.inputRouter.getActiveWriter(),
      canUndo: this.history.canUndo(),
      canRedo: this.history.canRedo(),
      gestureMode: this.gestureMode,
      gestureState: machine.getState(),
      airSubMode: this.airSubMode,
      airPaused: machine.isPaused(),
      airCursor: this.airCursor,
      airSaveTarget: this.airSaveTarget,
      airSaveProgress: this.airSaveProgress,
      modalSuspended: this.inputRouter.isModalSuspended(),
      diagnostics: this.diagnostics,
    };
  }

  setGestureMode(mode: GestureMode): void {
    if (this.gestureMode === mode) return;
    const wasEnabled = this.getActiveGestureMachine().getState() !== 'disabled';
    this.disableGestureTracking();
    this.gestureMode = mode;
    if (wasEnabled) {
      this.enableGestureTracking();
      this.markGestureReady();
    }
    this.emit();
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
    this.pinchMachine.updateCanvasSize(doc.canvas.width, doc.canvas.height);
    this.fingerBoardMachine.updateCanvasSize(doc.canvas.width, doc.canvas.height);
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
    this.pinchMachine.updateCanvasSize(document.canvas.width, document.canvas.height);
    this.fingerBoardMachine.updateCanvasSize(document.canvas.width, document.canvas.height);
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
    this.lastAirPanPoint = null;
    this.emit();
  }

  updateCalibration(profile: CalibrationProfile): void {
    this.pinchMachine.updateCalibration(profile);
    this.fingerBoardMachine.updateCalibration(profile);
  }

  enableGestureTracking(): number {
    this.airCursor = null;
    this.airSubMode = 'neutral';
    this.airSaveTarget = null;
    this.airSaveProgress = 0;
    const token = this.getActiveGestureMachine().enable();
    this.emit();
    return token;
  }

  markGestureReady(): void {
    this.getActiveGestureMachine().markReady();
    this.emit();
  }

  markGestureError(): void {
    if (this.inputRouter.getActiveWriter() === 'air') {
      this.commitActiveStroke();
      this.inputRouter.endStroke('air');
    }
    this.getActiveGestureMachine().markError();
    this.airCursor = null;
    this.airSubMode = 'neutral';
    this.airSaveTarget = null;
    this.airSaveProgress = 0;
    this.lastAirPanPoint = null;
    this.emit();
  }

  disableGestureTracking(): void {
    const events = this.getActiveGestureMachine().disable(performance.now());
    if (events.some((e) => e.type === 'stroke-end') && this.inputRouter.getActiveWriter() === 'air') {
      this.commitActiveStroke();
      this.inputRouter.endStroke('air');
    }
    this.airCursor = null;
    this.airSubMode = 'neutral';
    this.airSaveTarget = null;
    this.airSaveProgress = 0;
    this.lastAirPanPoint = null;
    this.emit();
  }

  toggleAirPaused(): boolean {
    const machine = this.getActiveGestureMachine();
    const nextPaused = !machine.isPaused();
    const events = machine.setPaused(nextPaused, performance.now());
    if (events.some((e) => e.type === 'stroke-end') && this.inputRouter.getActiveWriter() === 'air') {
      this.commitActiveStroke();
      this.inputRouter.endStroke('air');
    }
    this.lastAirPanPoint = null;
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

    const result = this.getActiveGestureMachine().processFrame(frame);
    this.airSubMode = result.airSubMode;
    this.airSaveTarget = result.saveTarget;
    this.airSaveProgress = result.saveProgress;

    if (result.pointer) {
      this.airCursor = {
        x: result.pointer.x,
        y: result.pointer.y,
        outOfBounds: result.outOfBounds,
        speedClamped: result.speedClamped,
        armingProgress: result.armingProgress,
      };
    } else if (result.state === 'lost' || result.state === 'searching' || result.state === 'disabled') {
      this.airCursor = null;
      this.lastAirPanPoint = null;
    }

    let triggeredSaveTarget: SaveHandTarget | null = null;

    for (const ev of result.events) {
      if (ev.type === 'stroke-begin') {
        // When user selected Hand tool in 2-finger Select mode, 1-finger DRAW pans viewport;
        // Open-palm ERASE always erases regardless of selected tool.
        if (
          ev.toolOverride !== 'eraser' &&
          this.toolProperties.tool === 'hand' &&
          !this.inputRouter.isModalSuspended()
        ) {
          this.lastAirPanPoint = { x: ev.canvasPoint.x, y: ev.canvasPoint.y };
        } else if (this.inputRouter.beginStroke('air')) {
          this.lastAirPanPoint = null;
          const resolvedTool =
            ev.toolOverride ?? (this.toolProperties.tool === 'eraser' ? 'eraser' : 'brush');
          const resolvedSize =
            ev.toolOverride === 'eraser'
              ? Math.max(this.toolProperties.size, 36)
              : this.toolProperties.size;

          this.activeStrokeBuilder = new StrokeBuilder({
            id: createOperationId('air-stroke'),
            tool: resolvedTool,
            style: {
              color: this.toolProperties.color,
              size: resolvedSize,
              opacity: resolvedTool === 'eraser' ? 1 : this.toolProperties.opacity,
            },
            initialPoint: {
              x: ev.canvasPoint.x,
              y: ev.canvasPoint.y,
              t: ev.timestampMs,
            },
            minStepDistance: 3.5,
          });
        }
      } else if (ev.type === 'stroke-move') {
        if (this.lastAirPanPoint && this.toolProperties.tool === 'hand') {
          const dx = (ev.canvasPoint.x - this.lastAirPanPoint.x) * this.viewport.zoom;
          const dy = (ev.canvasPoint.y - this.lastAirPanPoint.y) * this.viewport.zoom;
          this.viewport = panViewportBy(this.viewport, dx, dy);
          this.lastAirPanPoint = { x: ev.canvasPoint.x, y: ev.canvasPoint.y };
        } else if (this.inputRouter.canUpdateStroke('air') && this.activeStrokeBuilder) {
          this.activeStrokeBuilder.addPoint({
            x: ev.canvasPoint.x,
            y: ev.canvasPoint.y,
            t: ev.timestampMs,
          });
        }
      } else if (ev.type === 'stroke-end') {
        this.lastAirPanPoint = null;
        if (this.inputRouter.endStroke('air')) {
          this.commitActiveStroke();
        }
      } else if (ev.type === 'save-gesture') {
        triggeredSaveTarget = ev.target;
      }
    }

    this.emit();

    if (triggeredSaveTarget !== null && !this.inputRouter.isModalSuspended()) {
      for (const listener of this.saveGestureListeners) {
        listener(triggeredSaveTarget);
      }
    }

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
    this.lastAirPanPoint = null;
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
