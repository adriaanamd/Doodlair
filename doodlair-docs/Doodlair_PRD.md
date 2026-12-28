# Doodlair
## Product Requirements Document & Technical System Design

**Version:** 0.1.0 — Proposed baseline  
**Date:** December 28, 2026  
**Product:** Doodlair (Doodle + Air)  
**Target:** Windows-first, offline-first desktop digital art studio  
**Status:** Ready for architectural validation and MVP planning  
**Implementation:** Electron · React · TypeScript · Vite · MediaPipe

> Draw in the air. Create without limits.

---

## 1. Executive summary

Doodlair is a standalone digital painting application that converts hand movements captured by a normal webcam into drawing and editing commands. It supports both contactless gesture interaction and conventional mouse/pen workflows. Its purpose is to make air drawing a useful creative interaction model, rather than simply a computer vision demonstration.

Doodlair is an independent implementation of a general gesture-drawing concept, motivated by the earlier Beyond the Brush project. It shall have its own visual identity, architecture, source code, gesture mappings, interaction design and artwork. Existing project-specific assets, interfaces, and proprietary code are not required.

The first release will have no hosted backend, accounts, analytics requirement or cloud dependency. The webcam feed, model inference, documents and exports remain on the user's device. Offline operation includes a locally bundled model, WASM runtime and any other required assets.

### 1.1 Product goals

- Draw smooth, responsive strokes using a commodity RGB webcam, without specialized tracking hardware.
- Provide a complete conventional drawing fallback: mouse, touch or pen where supported by the host.
- Prevent accidental marks, commands and destructive actions when hands move naturally.
- Enable native project creation, editing, reopening, autosave, recovery and export.
- Offer a recognizable, accessible creative workspace with independently designed visuals.
- Establish measurable quality gates, reproducible builds, release automation and regression tests.
- Demonstrate real-time computer vision, interaction design and desktop application engineering.

### 1.2 Non-goals for v1

- Collaborative editing, social feeds, cloud sync, accounts or subscription services.
- AI-generated images, generative fill, automatic tracing of arbitrary artwork, or biometric identification.
- VR headsets, stereoscopic tracking, depth cameras or full-body tracking.
- Feature parity with professional illustration suites.
- Custom neural-network training before a pretrained hand-landmark baseline has been validated.
- Linux/macOS installers at the Windows MVP milestone.
- Reproduction of another project's exact UI, code, assets or benchmark results.

### 1.3 Key product decisions

| Decision | Proposed baseline | Rationale |
|---|---|---|
| Runtime | Electron | Consistent Chromium runtime, webcam and Canvas/WASM ecosystem; native file dialogs and packaging |
| UI | React + TypeScript + Vite | Typed component-based interface and familiar workflow |
| Vision | MediaPipe Hand Landmarker | Evaluate a pretrained 21-landmark hand-tracking pipeline before custom models |
| Gesture recognition | Deterministic temporal state machine | Explainability, testability, configurable thresholds |
| Rendering | Canvas 2D with retained action/document model | Start simple; introduce WebGL only if measured bottlenecks justify it |
| Persistence | Native filesystem; JSON preferences and manifest | Portable, local-first documents; no database required for MVP |
| Gallery indexing | SQLite only if warranted | Optional later feature, not a prerequisite for editing |
| Build | electron-vite and Electron Builder (proposed) | Separate main/preload/renderer bundles and reproducible installer |
| Distribution | Windows x64 first | Matches likely development and evaluation environment |

Decision status: proposed, not validated by implementation. Exact dependency versions and licenses must be reviewed and pinned during Phase 0.

---

## 2. Users and scenarios

### 2.1 Personas

| Persona | Need | Success condition |
|---|---|---|
| Casual creator | Draw, experiment and export art without setup complexity | Creates and saves a first sketch after a short tutorial |
| Gesture-based artist | Paint contactlessly without constantly losing tracking | Predictable pointer, intentional strokes, low perceived delay |
| Educator/presenter | Annotate drawings or a blank board while standing | Clear gestures, readable strokes and reliable full-screen mode |
| Conventional artist | Use a webcam optionally without losing familiar controls | Can finish the same document with camera disabled |
| Developer/QA evaluator | Inspect performance and reproduce gesture bugs | Deterministic fixture replay, diagnostics and repeatable test reports |

### 2.2 Core user journeys

1. **First launch:** Open app → choose input method → camera consent (optional) → calibration → blank document → draw → save/export.
2. **Air drawing:** Position hand in usable tracking region → move pointer → pinch to draw → release to stop → select a tool via ordinary UI → continue.
3. **Conventional drawing:** Decline/disable camera → select tool → draw with mouse/pen → save/export normally.
4. **Recovery:** Relaunch after crash → inspect recoverable draft → restore or dismiss → continue editing without overwriting original.
5. **Camera failure:** Disconnect camera or revoke permission → terminate active stroke → notify user → switch to mouse/pen → preserve artwork.
6. **Project reopening:** Choose a recent item or browse → validate the document → load canvas → continue editing → save revision.

### 2.3 Use case inventory

| ID | Use case | Actor | Release |
|---|---|---|---|
| UC-01 | Create/open/save/save as document | Creator | MVP |
| UC-02 | Select or disable camera | Creator | MVP |
| UC-03 | Calibrate tracking and gestures | Gesture creator | MVP |
| UC-04 | Draw and erase using gestures | Gesture creator | MVP |
| UC-05 | Draw and erase using pointer devices | Creator | MVP |
| UC-06 | Change color, brush thickness and opacity | Creator | MVP |
| UC-07 | Undo and redo editing commands | Creator | MVP |
| UC-08 | Pan, zoom and fit canvas | Creator | MVP |
| UC-09 | Export PNG | Creator | MVP |
| UC-10 | Restore autosave after unexpected exit | Creator | MVP |
| UC-11 | Organize artwork by layers and shapes | Creator | v1 |
| UC-12 | Customize gestures and profiles | Gesture creator | v1 |
| UC-13 | Browse local project gallery | Creator | v1 |
| UC-14 | Export JPEG, PDF and supported vector formats | Creator | v1 |
| UC-15 | Use presentation/annotation mode | Presenter | v1 |
| UC-16 | Use two-handed interaction | Gesture creator | Later |
| UC-17 | Recognize and regularize selected shapes | Creator | Later |

### 2.4 Scope and release hierarchy

**MVP (P0):** project lifecycle, canvas, basic brushes/eraser, camera selection, one-hand tracking, calibration, intentional pinch-to-draw, visual cursor/status, conventional controls, undo/redo, zoom/pan, PNG export, autosave/recovery, offline installer, core accessibility and CI.

**v1 (P1):** layers, shapes, text, additional brush presets, local gallery, configurable gesture profiles, presentation mode, additional export formats, performance diagnostics and installer polish.

**Post-v1 (P2):** optional bimanual controls, adaptive smoothing, shape snapping/classification, customizable shortcut sets, SVG import if needed, cross-platform packaging and additional render acceleration.

P0 requirements block MVP release. P1 requirements block the eventual v1 release only if admitted into its approved scope. P2 is a backlog, not a commitment.

---

## 3. UX and interaction design

### 3.1 Visual identity

Doodlair should feel like approachable desktop creative software: a neutral graphite workspace, spacious canvas, compact tool shelf, restrained cyan/indigo accents, readable typography, minimal decorative copy, and consistent hover/focus/disabled states. Offer a light theme after core contrast behavior is validated. The canvas background and exported artwork are independent of the interface theme.

### 3.2 Workspace layout

```text
┌───────────────────────────────────────────────────────────────────────┐
│ Doodlair   File  Edit  View  Tools  Help             Sketch.doodlair * │
├─────────┬─────────────────────────────────────────┬───────────────────┤
│ Select  │                                         │ Tool properties   │
│ Brush   │                                         │ Color / size      │
│ Eraser  │                 CANVAS                  │ Opacity           │
│ Shapes¹ │                                         ├───────────────────┤
│ Text¹   │             • tracked cursor            │ Gesture controls  │
│ Hand    │                                         │ [ Enable camera ] │
│ Zoom    │                                         │ Tracking: Ready   │
│         │                                         │ [ preview toggle ]│
│         │                                         ├───────────────────┤
│         │                                         │ Layers¹ / History │
├─────────┴─────────────────────────────────────────┴───────────────────┤
│ Mouse / Air mode     Tracking status         100%   Fit    1920×1080  │
└───────────────────────────────────────────────────────────────────────┘
¹ v1 feature; not displayed as an active MVP feature.
```

The layout is conceptual, not a binding pixel-perfect mockup. The exact iconography and spacing are to be designed independently.

### 3.3 Screens and dialogs

| Screen | Required behavior |
|---|---|
| Welcome/recent | New document, open existing, recent files; skip directly to workspace |
| New canvas | Width, height, background, preset and custom dimensions; validate bounds |
| Workspace | Toolbar, canvas, tool properties, camera controls, tracking status, zoom |
| Camera setup | Device selector, privacy notice, optional live preview and retry |
| Calibration | Dominant hand, comfortable range, mirrored direction, pinch samples and confirmation |
| Save / export | Native file picker, format/dimension controls, progress and actionable errors |
| Recovery | List recoverable drafts with timestamps; preview/restore/dismiss |
| Settings | Input modes, gestures, shortcuts, performance options; reset defaults |
| Diagnostics | Opt-in FPS, processing latency, dropped frames and tracking state; no raw video logging |
| About | Version, third-party notices, offline/privacy explanation |

### 3.4 Accessibility and fallback

- Every MVP action must have a non-camera path.
- Use accessible names, visible keyboard focus, semantic controls and logical focus order.
- Provide text or icon-plus-text indication of tracking state; do not rely on color alone.
- Native dialogs and destructive operation confirmation are keyboard accessible.
- Users may pause camera tracking immediately; the UI remains interactive.
- Gesture thresholds and comfortable motion bounds should be adjustable without forcing unnatural poses.
- Avoid monopolizing pointer events when menus, text inputs or modal dialogs are active.
- Support high-DPI displays and resizing; canvas logical coordinates must remain stable.

---

## 4. Functional requirements

Acceptance statements below describe required behavior, not verified implementation.

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-001 | Create a project | P0 | Valid dimensions and background yield an editable canvas; invalid sizes are rejected with explanation |
| FR-002 | Open a native project | P0 | Valid supported version opens; corrupt or unsupported input shows an error without replacing current document |
| FR-003 | Save / Save As | P0 | Reopen restores content, dimensions and edit state; cancellation leaves current document intact |
| FR-004 | Dirty-state protection | P0 | Unsaved edits prompt save/discard/cancel on new, open, close or quit |
| FR-005 | Select camera device | P0 | Selected permitted device starts; unavailable device is safely handled |
| FR-006 | Explicit camera enable/disable | P0 | No capture before user action; active tracks stop on disable or quit |
| FR-007 | Track one hand | P0 | Latest valid landmark frame provides timestamped normalized landmarks and handedness/confidence metadata when available |
| FR-008 | Map gesture pointer | P0 | Calibrated hand motion maps to logical canvas coordinates and follows zoom/pan transform |
| FR-009 | Draw through an intentional gesture | P0 | Pinch engagement begins a stroke only after valid tracking and configured gesture confirmation; release commits it |
| FR-010 | Tracking-loss handling | P0 | Loss terminates or safely cancels in-progress stroke; no connecting marks across reacquisition |
| FR-011 | Gesture calibration | P0 | User can configure working space, mirrored direction and pinch thresholds; reset is supported |
| FR-012 | Mouse/pen drawing | P0 | Pointer input creates strokes with camera disabled; pressure used only when valid and supported |
| FR-013 | Brush controls | P0 | Size, color and opacity are applied predictably to new strokes |
| FR-014 | Eraser | P0 | Erase affects document content, not interface background; undo restores affected content |
| FR-015 | Stroke smoothing | P0 | No interpolation across invalid tracking gaps; configurable conservative smoothing and jitter reduction |
| FR-016 | Undo/redo | P0 | A completed stroke or atomic editing action is one history operation; divergent edit clears redo |
| FR-017 | Canvas navigation | P0 | Pan, zoom and fit preserve underlying coordinates and artwork |
| FR-018 | PNG export | P0 | Output matches declared project bounds and alpha/background settings, without UI/cursor/preview |
| FR-019 | Autosave | P0 | Dirty projects receive periodic separate recoverable snapshots; save never corrupts last-good project |
| FR-020 | Recovery | P0 | Unexpected exit exposes a restorable draft; restoring does not overwrite original without explicit save |
| FR-021 | Offline operation | P0 | Installation includes model/runtime; primary journeys work without network after installation |
| FR-022 | Gesture and camera status | P0 | User sees disabled, initializing, ready, drawing, poor tracking, lost and error states |
| FR-023 | Settings persistence | P0 | User preferences persist across restart and recover defaults when invalid |
| FR-024 | Layer management | P1 | Create, rename, reorder, hide, lock and delete layers; document and supported undo operations preserve order |
| FR-025 | Shapes | P1 | Line, rectangle, ellipse and optional polygon can be previewed and committed; properties correctly persist |
| FR-026 | Text | P1 | Insert and edit text with supported font and style; missing fonts have an explicit fallback |
| FR-027 | Gesture profiles | P1 | Edit supported bindings and thresholds; validate conflicts; restore defaults |
| FR-028 | Local gallery | P1 | Recent/known projects show metadata and thumbnails without uploading art |
| FR-029 | JPEG/PDF export | P1 | Output matches specified bounds; transparent regions are flattened for formats requiring it |
| FR-030 | SVG export | P1 | Supported vector operations export as geometry; unsupported effects are flattened or explicitly reported |
| FR-031 | Presentation mode | P1 | Full-screen annotation mode, unobtrusive controls and immediate exit; no automatic screen capture |
| FR-032 | Diagnostics | P1 | Show measured frame rate, processing time, dropped frames and status without exposing camera footage |
| FR-033 | Two-hand controls | P2 | Second hand enables explicitly mapped navigation/modifiers; ambiguity never causes destructive edits |
| FR-034 | Shape assistance | P2 | Suggest recognized simple shapes; only explicit acceptance changes committed artwork |
| FR-035 | File association | P1 | Installer may associate .doodlair after user consent; delegated open follows the same validation as File → Open |

### 4.1 Input rules

- Drawing is independent of camera preview rendering.
- Mouse and gesture input must be arbitrated by one input router; concurrent sources cannot mutate the same active stroke.
- Pointer motion alone must never create paint.
- All destructive operations (clear canvas, delete project, overwrite export) require explicit UI action or confirmation.
- Menus and modal dialogs suspend gesture drawing.
- When tracking becomes unreliable, pause rather than guess.
- Pointer, gesture classification and document mutation are separate concepts.

---

## 5. Computer vision and gesture design

### 5.1 Pipeline

```mermaid
flowchart TD
    C[Webcam capture] --> B[Latest-frame buffer]
    B --> W[Vision worker / isolated inference]
    W --> L[Timestamped hand landmarks]
    L --> V{Valid tracking?}
    V -->|No| X[Release active gesture and suspend drawing]
    V -->|Yes| N[Normalize and calibrate coordinates]
    N --> F[Temporal filter]
    F --> G[Gesture state machine]
    G --> R[Input router and command dispatcher]
    R --> D[Document and drawing engine]
    D --> P[Canvas presentation]
    L --> S[Tracking indicators and diagnostics]
```

**Implementation rule:** use latest-frame processing with a bounded queue (initial capacity one pending frame). Drop stale frames rather than allowing input latency to accumulate. Timestamp every frame with a monotonic clock. A worker should own model execution if the selected MediaPipe build and packaged runtime support it; otherwise isolate or rate-limit the inference and prove renderer responsiveness before release. Benchmark CPU and available acceleration paths, and handle fallback gracefully.

### 5.2 Landmark interpretation

Use the standard hand landmark representation rather than hard-coded image pixels. Represent each point by normalized coordinates and use an appropriate model-provided confidence/handedness result when available. Normalize gesture distances by a stable hand-scale estimate to reduce variation at different camera distances. Exact thresholds are calibration parameters, not universal constants.

For pinch detection, use the distance between thumb tip and index tip relative to palm scale. Establish two thresholds: a lower threshold for engagement and a higher threshold for release. Validate that release threshold exceeds engagement threshold. Require a short confirmation window, and tune confirmation duration by experiment rather than adding excessive latency.

A basic exponential moving average may smooth pointer coordinates; the filter shall be time-aware, reset on reacquisition, and use adjustable responsiveness. Evaluate an adaptive filter only if baseline measurements warrant it.

### 5.3 Gesture vocabulary

| Interaction | Default | Release |
|---|---|---|
| Move pointer | Index-fingertip movement with valid tracked hand | MVP |
| Begin/continue stroke | Thumb–index pinch after confirmation | MVP |
| End stroke | Release pinch; camera disable; tracking loss | MVP |
| Pause air mode | Visible button or keyboard shortcut | MVP |
| Navigate | Conventional mouse wheel/hand tool/keyboard | MVP |
| Select a tool | Conventional toolbar click or shortcut | MVP |
| Toggle brush/eraser | Optional stable gesture, with visible feedback | v1 |
| Undo/redo | Optional remappable gesture after deliberate confirmation | v1 |
| Pan or zoom with second hand | Explicit bimanual mode | Later |

Defaults are provisional pending ergonomic tests. Do not assign a large number of visually similar gestures or gestures that are likely to occur accidentally.

### 5.4 State machine

```mermaid
stateDiagram-v2
    [*] --> Disabled
    Disabled --> Initializing: Enable
    Initializing --> Searching: Camera and model ready
    Initializing --> Error: Initialization failed
    Searching --> Hover: Valid tracking and release baseline
    Hover --> Arming: Candidate pinch
    Arming --> Hover: Candidate rejected
    Arming --> Drawing: Confirmed pinch
    Drawing --> Hover: Release and commit
    Hover --> Lost: Invalid tracking
    Arming --> Lost: Invalid tracking
    Drawing --> Lost: End stroke safely
    Lost --> Searching: Reacquire and require released hand
    Error --> Initializing: Retry
    Searching --> Disabled: Disable
    Hover --> Disabled: Disable
    Arming --> Disabled: Disable
    Drawing --> Disabled: End stroke and disable
    Lost --> Disabled: Disable
    Error --> Disabled: Disable
```

The implementation shall not leave Drawing with an unclosed command. Reacquisition requires a neutral/released state before drawing can restart. A session-generation token invalidates late worker responses after camera restart or document switch.

### 5.5 Calibration

1. Choose camera and dominant hand; display live preview only if enabled.
2. Select mirrored orientation that matches user expectation.
3. Guide user through comfortable canvas reach, recording valid minimum/maximum bounds.
4. Obtain several open-hand and pinch samples; reject insufficient or overlapping samples.
5. Derive bounded hysteresis thresholds and preview the pointer without drawing.
6. Confirm, save a local profile or reset. Per-camera profiles are optional v1 scope.

Camera preview remains uncaptured and unrecorded by default. Out-of-range coordinates are rejected or clipped before commands are accepted; visual feedback should distinguish tracking loss from canvas bounds.

### 5.6 Edge cases

- Different hand scale, lighting, partial occlusion, fast movement and cluttered backgrounds.
- Left-handed operation, mirrored coordinates, aspect-ratio mismatch and device rotation.
- Camera unavailable, busy, permission denied, disconnected or device changed.
- A second person appears: maintain one active hand with continuity; if ambiguous, pause.
- Long-held pinch, transient model false positive, inconsistent landmarks and low confidence.
- Webcam worker initialization failure, backlog, inference exception or model asset missing.
- Document switch, focus loss, modal dialog or input-source switch during active stroke.
- Camera restart with late frames from previous session.
- Process suspend/resume or long timestamp gap: reset filter and require released hand.

---

## 6. Technical architecture

### 6.1 Logical deployment design

```mermaid
flowchart TB
    subgraph Renderer["Electron renderer (sandboxed)"]
        UI[React UI] --> CMD[Application commands]
        CAM[Camera controller] --> VW[Vision worker]
        VW --> GE[Gesture engine]
        GE --> IR[Input router]
        UI --> IR
        IR --> CMD
        CMD --> DM[Document model / history]
        DM --> RE[Canvas renderer]
        UI --> PB[Typed preload API]
        CMD --> PB
    end
    PB -->|Validated IPC| MP
    subgraph Main["Electron main process"]
        MP[IPC handlers + lifecycle]
        MP --> FS[Project storage / recovery]
        MP --> DL[Native dialogs]
        MP --> PS[Preferences]
        MP --> EX[Export file writing]
    end
    FS --> DISK[(Local user files)]
    PS --> DISK
    EX --> DISK
```

### 6.2 Component responsibility

| Component | Responsibility | Must not do |
|---|---|---|
| Main process | App lifecycle, windows, permission policy, native dialogs, filesystem, IPC validation | Expose unrestricted shell/filesystem operations to renderer |
| Preload | Explicit, typed contextBridge contract | Expose Node, Electron internals or generic IPC send |
| Renderer UI | Menus, tool controls, dialogs, status and state selection | Own inference timing or direct filesystem access |
| Camera service | Device discovery, capture, frame scheduling, stream teardown | Store raw camera video |
| Vision worker | Model initialization and landmark inference | Change the active document or dispatch destructive commands |
| Gesture engine | Calibration, normalization, temporal logic, intent generation | Render or persist artwork |
| Input router | Unify pointer/gesture/shortcut events and enforce ownership | Allow multiple active writers |
| Application layer | Validate tool actions and coordinate document operations | Depend on browser UI details |
| Document domain | Strokes/objects, immutable or controlled updates, history, validation | Depend on MediaPipe or Electron |
| Rendering engine | Transform logical coordinates, rasterization, overlays, compositing | Persist transient camera feedback into art |
| Storage service | Project format, atomic save, recovery, migration | Trust project file paths or contents implicitly |
| Export service | Render output at requested bounds and write validated bytes | Assume every format supports every visual effect |

The desktop app is a modular monolith with process isolation and workers; there is no rationale for microservices or service infrastructure at MVP scale.

### 6.3 Proposed repository layout

```text
doodlair/
├── src/
│   ├── main/
│   │   ├── lifecycle/
│   │   ├── ipc/
│   │   ├── permissions/
│   │   ├── storage/
│   │   └── export/
│   ├── preload/
│   ├── renderer/
│   │   ├── app/
│   │   ├── features/
│   │   │   ├── workspace/
│   │   │   ├── camera/
│   │   │   ├── calibration/
│   │   │   ├── settings/
│   │   │   └── recovery/
│   │   └── ui/
│   ├── application/
│   │   ├── commands/
│   │   └── input/
│   ├── domain/
│   │   ├── documents/
│   │   ├── strokes/
│   │   ├── history/
│   │   └── gestures/
│   ├── rendering/
│   ├── vision/
│   │   ├── workers/
│   │   └── adapters/
│   └── shared/
│       ├── contracts/
│       └── validation/
├── resources/
│   ├── models/
│   ├── wasm/
│   └── licenses/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   ├── fixtures/
│   └── performance/
├── docs/
├── scripts/
└── .github/workflows/
```

Enforce boundaries via dependency rules and linting. Domain code must run without Electron and webcam dependencies. Shared contracts are serializable and versioned when necessary.

### 6.4 Proposed technologies

| Concern | Candidate |
|---|---|
| Runtime and UI | Electron, React, TypeScript, electron-vite |
| Styling and accessible UI | CSS/Tailwind, accessible component primitives |
| Vision | @mediapipe/tasks-vision and local model/runtime assets |
| Rendering | CanvasRenderingContext2D, optional OffscreenCanvas where proven |
| UI state | Zustand or React state; choose during prototype |
| Validation | Zod or equivalent typed runtime validation |
| Persistence | Node filesystem APIs in main; local JSON project/settings |
| Packaging | Electron Builder; Windows NSIS/x64 |
| Unit / integration | Vitest |
| UI / desktop E2E | Playwright Electron support, following validation on pinned versions |
| Static analysis | TypeScript strict mode, ESLint, formatter, dependency checks |
| Automation | GitHub Actions |

Review official docs for pinned versions, package compatibility, licensing, resource paths and platform restrictions before implementation. No claim is made that every optional integration already works.

### 6.5 Data flow diagram (Level 1)

```mermaid
flowchart LR
    U[User] -->|Pointer, gestures, commands| P1((1. Input acquisition))
    C[Camera device] -->|Frames| P1
    P1 -->|Input intents| P2((2. Interpret and validate))
    P2 -->|Editing commands| P3((3. Modify document))
    P3 <--> D1[(Working document and history)]
    P3 -->|Artwork / status| U
    U -->|Open/save/export| P4((4. File operations))
    D1 <--> P4
    P4 <--> D2[(Project files and recovery)]
    P4 --> D3[(Exported artwork)]
    U -->|Setup preferences| P5((5. Configure application))
    P5 <--> D4[(Local settings)]
    P5 --> P1
    P5 --> P2
```

### 6.6 Data flow (Level 2: air drawing)

```mermaid
flowchart LR
    A[Webcam frame] --> P21((2.1 Acquire latest frame))
    P21 --> P22((2.2 Infer hand landmarks))
    P22 --> P23((2.3 Validate confidence and continuity))
    P23 --> P24((2.4 Calibrate and map coordinates))
    P24 --> P25((2.5 Smooth / classify gesture))
    P25 --> P26((2.6 Route input intent))
    S[(Calibration profile)] --> P24
    S --> P25
    P26 -->|Validated commands| D[Document engine]
    P23 -->|Invalid tracking| T[Status and suspend]
    T --> P26
```

### 6.7 Editing sequence

```mermaid
sequenceDiagram
    participant Cam as Camera
    participant V as Vision worker
    participant G as Gesture engine
    participant I as Input router
    participant D as Document engine
    participant R as Canvas renderer
    Cam->>V: Latest frame + timestamp
    V->>G: Valid landmarks
    G->>I: Hover / begin / update / end intent
    I->>D: Validated stroke command
    D->>R: Incremental change
    R-->>I: Frame presentation
    Note over G,D: Tracking loss ends active stroke; neutral baseline required to resume.
```

---

## 7. Drawing and document engine

### 7.1 Domain behavior

- Store artwork in logical project coordinates, not display or camera pixels.
- A stroke captures points, timestamps if useful, brush settings, and optional normalized pressure.
- Keep transient stroke previews separate from committed editing operations.
- On commit, the current stroke becomes a single history command.
- Render invalidation is localized where practical; zoom and pan do not mutate underlying artwork.
- Keep cursor, webcam preview, selection outlines and debug overlays out of export output.
- Use device-pixel-ratio-aware backing buffers while preserving logical coordinates.
- Bound canvas dimensions, total pixels, point count, project size and history memory.

### 7.2 Tool model

| Tool | MVP behavior | v1 expansion |
|---|---|---|
| Brush | Continuous solid strokes with size, color and opacity | Additional brush presets and pressure adaptation |
| Eraser | Undoable compositing operation | Layer-aware erasing and configurable strength |
| Hand | Pan view | Optional inertial navigation |
| Zoom | Fit, in/out, percentage | More view shortcuts |
| Selection | Not required for raster strokes | Object selection, move/resize/rotate |
| Shapes | Deferred | Line, rectangle, ellipse, optional polygon |
| Text | Deferred | Position and edit text with validated styles |

Eraser semantics must be represented explicitly in history and replay, not simulated by painting the UI background color. If the v1 layer model changes document rendering semantics, version and migrate the project format without silently losing art.

### 7.3 Document lifecycle and native file format

Proposed extension: **.doodlair**. MVP uses a versioned JSON project containing documented data; later binary assets may justify a bounded container format. Native projects are editable; PNG is not a substitute for source.

```json
{
  "formatVersion": 1,
  "documentId": "example-uuid",
  "title": "Untitled Sketch",
  "canvas": { "width": 1920, "height": 1080, "background": "#ffffff" },
  "operations": [
    {
      "id": "example-stroke-id",
      "kind": "stroke",
      "tool": "brush",
      "style": { "color": "#202020", "size": 8, "opacity": 1 },
      "points": [
        { "x": 100, "y": 120 },
        { "x": 105, "y": 124 }
      ]
    }
  ],
  "metadata": { "createdAt": "2026-12-28T00:00:00Z", "modifiedAt": "2026-12-28T00:00:00Z" }
}
```

Illustrative format, not final wire schema. Store a single base layer in MVP if that simplifies later migration. Persistent undo/redo across reopening is optional; artwork and editable operations must reopen accurately. Do not claim that historical undo across sessions exists unless implemented and tested.

### 7.4 Conceptual entity relationships (v1 target)

```mermaid
erDiagram
    PROJECT ||--|| CANVAS : defines
    PROJECT ||--o{ LAYER : contains
    LAYER ||--o{ ART_OPERATION : orders
    ART_OPERATION ||--o{ STROKE_POINT : may_contain
    PROJECT ||--o{ RECOVERY_SNAPSHOT : has
    PREFERENCES ||--o{ CALIBRATION_PROFILE : includes
    PROJECT {
        string id PK
        int formatVersion
        string title
        datetime modifiedAt
    }
    CANVAS {
        int width
        int height
        string background
    }
    LAYER {
        string id PK
        string name
        int order
        boolean visible
        boolean locked
    }
    ART_OPERATION {
        string id PK
        string kind
        json properties
        int order
    }
    STROKE_POINT {
        float x
        float y
        float pressure
    }
    RECOVERY_SNAPSHOT {
        string id PK
        datetime savedAt
    }
    CALIBRATION_PROFILE {
        string id PK
        json bounds
        json gestureThresholds
    }
```

This is a logical data model, not a requirement to implement a relational database. Recovery snapshots and preferences live outside exported project content. v1 layer arrays and operations must preserve deterministic order.

### 7.5 Saving and recovery

- Serialize a stable version of the document; validate before writing.
- Save through a temporary sibling file and use a tested replacement strategy appropriate for Windows; preserve the last valid file if replacement fails.
- Autosave dirty content at a proposed interval of 30 seconds and on selected lifecycle events; retain a bounded number of snapshots, separate from manual saves.
- Use one writer per document, prevent stale save completions overwriting newer changes, and surface disk full/permission errors.
- Loading untrusted files validates schema, sizes, ranges, operation counts, identifiers and version compatibility before changing UI.
- Unknown future versions open with a clear unsupported-version error; migrations are explicit, testable and non-destructive.
- Never store raw camera frames, landmark histories or user media in project files.

### 7.6 Export behavior

PNG output is rendered from the document at project resolution or an explicitly chosen supported scale. It must be device-pixel-ratio independent. Use an offscreen render target and enforce allocation limits. Preview and saved result must agree on background and alpha.

JPEG uses a selected flat background and adjustable quality. PDF contains the artwork at specified page sizing; preserve vectors only when actually supported. SVG export reports when erasing/compositing or other effects require raster fallback; it does not imply that all output remains fully vector-editable.

---

## 8. IPC, storage and security

### 8.1 Example IPC contract

| Channel | Direction | Payload / result |
|---|---|---|
| project:open | Renderer → main | Main-owned file dialog → validated document or typed cancel/error |
| project:save | Renderer → main | Document DTO, authorized file token → result and updated token |
| project:saveAs | Renderer → main | Document DTO → main-owned file dialog → result |
| export:save | Renderer → main | Validated format and bounded bytes/options → native dialog and write result |
| recovery:list | Renderer → main | Recovery summaries |
| recovery:restore | Renderer → main | Validated recovery ID → project DTO |
| preferences:get | Renderer → main | Validated preference object |
| preferences:update | Renderer → main | Allowlisted preference fields → normalized result |
| app:version | Renderer → main | App version and approved diagnostics metadata |

Use explicit functions exposed via contextBridge, typed response envelopes, runtime validation, sender/frame validation and size limits. Do not expose arbitrary filesystem paths or arbitrary IPC channels. File capabilities/tokens are scoped to the approved document operation and process/session.

### 8.2 Trust boundaries

- Local app resources, packaged assets, renderer, preload and main are distinct privileges.
- Renderer: sandbox enabled, context isolation enabled, Node integration disabled.
- Strict CSP compatible with the tested local WASM/worker configuration; avoid broad remote script allowances and unrestricted eval.
- Deny untrusted navigation/window creation; allow only explicit safe external links via main-process policy.
- Restrict permissions to the trusted application origin and intended camera use; deny unrelated permissions.
- Stop media tracks, release frame buffers and terminate or reset workers on session shutdown.
- Do not log raw image/video content, personally identifying device labels or full project paths by default.
- Validate imported documents, cap allocations, and reject malformed payloads before privileged operations.
- Keep dependencies pinned; audit transitive dependencies, track third-party licenses and patch security issues.
- Code signing is preferred for distributed releases; if unavailable, document installer trust warnings and signing backlog honestly.
- No remote model loading, auto-upload, telemetry or mandatory account. Any later network capability requires separate requirements and consent.

### 8.3 Threat model

| Risk | Mitigation | Verification |
|---|---|---|
| Malicious project file | Schema validation, limits, safe parsing | Corrupt/oversized fixtures |
| Renderer compromise | Sandboxed renderer, constrained bridge, sender checks | IPC-denial tests |
| Unauthorized webcam use | Explicit opt-in, restricted permission policy, track shutdown | Permission and lifecycle tests |
| Excessive memory allocation | Project/canvas/point limits, bounded frame buffers | Stress and malicious-input tests |
| Data loss on crash or disk failure | Atomic replacement, bounded recovery snapshots | Fault-injection tests |
| Untrusted dependencies | Pinning, review, audit and license notices | CI reports and release checklist |
| External network requests | Packaged offline assets and restrictive origin policy | Disconnected packaged-app test |
| Incorrect update/release | Versioned migration and reproducible build checks | Installer smoke and migration tests |

---

## 9. Non-functional requirements and measurement

All values are proposed targets. Establish baseline results on actual hardware before treating them as achieved or advertising them.

| ID | Metric | Initial target / method |
|---|---|---|
| NFR-01 | Visual responsiveness | Target 60 FPS for ordinary 1080p workspace drawing; record frame-time percentiles during a defined 60-second workload |
| NFR-02 | Hand-tracking throughput | Target 30 processed FPS at 640×480 input on the baseline system; permit adaptive lower-rate mode with visible status |
| NFR-03 | Gesture latency | Target p95 ≤100 ms from timestamped acquired frame to visible stroke update; separately measure confirmation delay and, where feasible, true capture-to-display latency |
| NFR-04 | Startup | Target p95 ≤5 s cold launch to interactive canvas, excluding camera initialization; 10+ repetitions |
| NFR-05 | Memory | Aspirational ≤500 MB total app process-tree private working set in ordinary workspace; measure idle, tracking, large drawing and 30-minute soak; adjust only with recorded evidence |
| NFR-06 | Reliability | No crashes or unbounded resource growth in 30-minute baseline soak; test repeated camera enable/disable and project open/close |
| NFR-07 | Offline | Core journeys pass with network disconnected after installer installation |
| NFR-08 | Gesture recognition | Initial target ≥90% precision and recall for intentional default pinch transitions on a consented, labeled representative test set; report per-condition results and sample count |
| NFR-09 | False activation | Proposed ≤1 unintended stroke initiation per 10 minutes of representative non-drawing hand movement; report exact test protocol |
| NFR-10 | Recovery | Recover last successful autosave; normal execution target ≤30 s of unsaved changes lost, explicitly excluding failed/blocked disk writes |
| NFR-11 | Accessibility | Every P0 workflow completable without air gestures; keyboard focus, labels and no color-only status cues |
| NFR-12 | Compatibility | Windows x64 on supported OS versions confirmed during spike; no dedicated GPU required for baseline CPU path |
| NFR-13 | Error resilience | Tracking loss, camera removal, denied permission and worker failure must not crash app or corrupt projects |
| NFR-14 | Export correctness | Exact pixel dimensions; deterministic document content within defined renderer tolerances; no camera or UI overlay |

### 9.1 Hardware matrix

| Role | Hardware | Usage |
|---|---|---|
| Primary baseline | Intel Core i5-10400 desktop, actual RAM/GPU inventory to confirm | CPU-only tracking baseline, 1080p canvas, installer tests |
| Development / high-performance | Acer Nitro V 15, i5-13420H, RTX 4050, 16 GB RAM | Development, acceleration evaluation, high-load tests |
| Low-resource exploratory | Fujitsu Q5010, Celeron N4000, 4 GB RAM | Feasibility investigation; not a release requirement until measured |

Initial safe bounds: 4096×4096 maximum canvas per dimension and 16 million total pixels; 50 MB project file size and 1 million total stroke points as provisional validation limits. Set practical memory and history caps after profiling. A 4 GB minimum RAM claim is not approved until an installed build passes on appropriate hardware.

### 9.2 Required experiments

- Camera resolution and inference-rate sweep; evaluate FPS, p95 latency, CPU and memory.
- Smoothing sweep on synthetic/replayed and consented gesture traces; measure jitter and lag.
- Hold/move/release recognition tests under multiple lighting/distance/handedness conditions.
- Compare static vs incremental canvas redraws on progressively larger point counts.
- Validate worker and packaged local model behavior under offline conditions.
- Measure memory before/after camera shutdown and repeated document transitions.

Record device configuration, app commit, model asset/version, input resolution, workload, duration, measurement method and raw aggregate results. Do not infer user-study performance from automated fixture accuracy.

---

## 10. Quality assurance and release gates

### 10.1 Testing pyramid

| Suite | Examples | Tool |
|---|---|---|
| Static | Strict typing, lint, module boundary rules | TypeScript / ESLint |
| Unit | Calibration, transforms, scale-normalized distance, hysteresis, history, document validation | Vitest |
| Integration | Input-to-document pipeline, replay, IPC validation, save/recovery, render/export | Vitest and platform harness |
| Desktop end-to-end | Create, draw, save, reopen, export, settings, recovery, camera fallback | Playwright Electron |
| Visual regression | Toolbar/canvas layout at window sizes and DPI; fixed artwork outputs | Playwright screenshots / image diff |
| Performance | Frame timing, inference, memory, long-run soak | Instrumented harness |
| Security / resilience | Invalid IPC, malformed files, disk failure, denial, worker restart | Automated fixtures + manual checks |
| Manual usability | Physical camera gestures, calibration, comfort, handedness and accessibility | Documented protocols |

### 10.2 Deterministic test infrastructure

Define a vision adapter interface accepting timestamped frames and returning landmark results. Inject prerecorded, synthetic or consented landmark traces into the test adapter; do not depend on a physical webcam for every CI job. Include released, stable pinch, noise near threshold, jitter, low confidence, out-of-order timestamps, tracking gaps, hand ambiguity and lost/reacquired sequences.

Use fake clocks or explicit timestamps for temporal tests. Renderer golden tests must specify tolerances for platform differences; verify exact content semantics independently. Camera integration still requires physical-device acceptance testing; mock tests alone do not establish real-world robustness.

### 10.3 Acceptance traceability

| Test ID | Requirement coverage | Scenario / assertion |
|---|---|---|
| AT-01 | FR-001–004 | New/save/open/dirty-close; valid round trip preserves artwork |
| AT-02 | FR-005–007,022 | Device permission and selection; error leaves fallback available |
| AT-03 | FR-008–011 | Replay calibrated pinch/release and lost/reacquired trace; no bridge strokes |
| AT-04 | FR-012–017 | Mouse and pen operations; eraser undo; zoom preserves geometry |
| AT-05 | FR-018 | Golden artwork exports at specified dimensions with no overlays |
| AT-06 | FR-019–020 | Simulated unexpected exit, restore separately, preserve original |
| AT-07 | FR-021 | Install and exercise MVP with networking disabled |
| AT-08 | FR-023 | Settings round-trip and corrupt settings fallback |
| AT-09 | NFR-01–06 | Benchmark, cold launches, 30-minute soak and resource reports |
| AT-10 | NFR-08–09 | Labeled physical gesture sessions and false-trigger observation |
| AT-11 | NFR-11,13 | Keyboard-only journey, removal/denial, worker errors |
| AT-12 | Security | Untrusted IPC, malformed and oversized input, no unintended camera capture |
| AT-13 | FR-024–027 | Layer ordering, shape/text round-trip, profile conflicts (v1) |
| AT-14 | FR-028–032 | Gallery, extra export modes, presentation and diagnostics (v1) |
| AT-15 | FR-033–034 | Ambiguous two-hand input and explicit shape acceptance (later) |
| AT-16 | FR-035 | Optional Windows file association opens only validated projects (v1) |

### 10.4 Blocking quality gates

- All required unit, integration and E2E tests pass; failures are triaged rather than hidden by unconditional retries or skipped assertions.
- Proposed coverage minimum: 85% line and 80% branch for core domain/gesture modules, 75% lines overall; review exclusions and meaningful edge-case coverage.
- Strict type check, lint and build pass; no unresolved release-blocking vulnerabilities or known data-loss defects.
- Installer starts and packaged offline flows succeed on a clean Windows environment.
- Stable gesture behavior is demonstrated by physical-device tests, not only mocked results.
- Critical performance gates are agreed after the spike; any accepted deviations are explicitly documented and re-evaluated.
- No release until camera shutdown, no-camera fallback, project validation and recovery pass.

### 10.5 CI/CD

```mermaid
flowchart LR
    P[Pull request] --> S[Lint + typecheck]
    S --> U[Unit tests + coverage]
    U --> I[Integration tests]
    I --> B[Build main/preload/renderer]
    B --> E[Windows desktop E2E]
    E --> Q[Required review + merge]
    Q --> T[Version tag]
    T --> K[Package Windows installer]
    K --> M[Clean-install smoke + offline checks]
    M --> R[Release artifacts and notes]
```

GitHub Actions workflows:

- **pr-validation:** clean locked dependency install; lint; typecheck; unit and integration tests; build; supported desktop E2E runner.
- **nightly-quality:** fixture corpus replay, extended stress tests, coverage trends and dependency audit.
- **release:** semantic version tag validation, architecture-specific packaging, installer test, artifact checksum, third-party notices, release notes, optional signing using protected secrets.
- **manual-benchmark:** collect baseline hardware performance metrics locally; attach reports to release review.

Use branch protection on the main branch, required successful checks and review where applicable. Never claim a successful release before packaged tests run. Keep hardware-dependent tests visibly tracked rather than silently skipping them.

---

## 11. Delivery plan

Phases are dependency-ordered rather than date commitments. Estimation begins only after the feasibility spike.

| Phase | Deliverables | Exit gate |
|---|---|---|
| 0 — Feasibility and architecture | Electron skeleton; packaged local model; camera consent; CPU baseline; original UX wireframe; ADRs | Offline packaged inference demonstrated, worker/fallback decision, benchmark recorded |
| 1 — Desktop foundation | Secure IPC; workspace; settings, native dialogs; CI and first installer | Type/lint/build/tests pass; camera disabled at launch |
| 2 — Vision and calibration | Capture lifecycle; latest-frame scheduling; tracker adapter; calibration; state machine; fixture replay | Valid tracking, intentional gesture transitions, safe loss handling |
| 3 — Drawing core | Brush/eraser, document model, input arbitration, canvas transform, history, conventional fallback | AT-03/04 pass and drawing remains responsive |
| 4 — Persistence and export | Native file schema; safe save; recovery; PNG render | Round-trip, corruption, disk failure and export tests pass |
| 5 — MVP hardening | Offline packaged build, performance tuning, accessibility, manual device tests, documentation | P0 coverage and release gates complete; tagged MVP |
| 6 — v1 creativity | Layers, shapes, text, additional export, gallery and gesture profiles | Approved P1 scope and migration tests pass |
| 7 — Advanced capabilities | Presentation enhancements, bimanual input, shape assistance, cross-platform investigation | Evidence-based roadmap and separate acceptance tests |

### 11.1 Initial implementation backlog

| ID | Work item | Dependencies | Deliverable |
|---|---|---|---|
| EP-001 | Scaffold desktop workspace | — | Secure running Electron app |
| EP-002 | Establish required CI/static rules | EP-001 | PR validation pipeline |
| EP-003 | Model/runtime licensing and packaging spike | EP-001 | Offline inference proof |
| EP-004 | Camera lifecycle adapter | EP-003 | Enable/disable/device select |
| EP-005 | Vision scheduling / adapter abstraction | EP-004 | Bounded inference and test adapter |
| EP-006 | Gesture domain and calibration | EP-005 | State machine and replay tests |
| EP-007 | Document domain and history | EP-001 | Typed editing model |
| EP-008 | Canvas renderer and pointer input | EP-007 | Conventional drawing |
| EP-009 | Input arbitration and gesture wiring | EP-006,008 | Air drawing |
| EP-010 | Workspace tools and camera status | EP-008,009 | Usable workspace |
| EP-011 | Native project persistence | EP-007 | Versioned project save/open |
| EP-012 | Recovery and failure handling | EP-011 | Autosave and restore |
| EP-013 | PNG export | EP-008,011 | Correct export output |
| EP-014 | E2E and physical camera test corpus | EP-009,010,011 | Core acceptance report |
| EP-015 | Performance, accessibility, security hardening | EP-012,013,014 | Release readiness report |
| EP-016 | Windows installer and release workflow | EP-015 | MVP package |
| EP-017 | Layer model and migration | EP-016 | v1 foundation |
| EP-018 | Advanced art tools and additional exports | EP-017 | v1 creative tools |
| EP-019 | Profiles, gallery and presentation | EP-016,017 | v1 usability features |

### 11.2 Definition of done (work item)

- Requirement and acceptance criteria are traceable.
- Code follows established module boundaries and is reviewed or self-reviewed with evidence.
- Relevant positive, negative and regression tests added.
- No unsupported claims in README or release notes.
- UI includes loading, empty, failure and recovery states as applicable.
- Documentation, schema or ADR updated when behavior changes.
- Required CI checks pass.

---

## 12. Risk register

| Risk | Likelihood / impact (initial) | Mitigation |
|---|---|---|
| MediaPipe runtime fails in packaged Electron environment | Medium / High | Phase 0 offline worker and packaging spike |
| Inference freezes renderer | Medium / High | Bounded queue, worker, CPU profiling, adaptive rate |
| Pinch ambiguity and accidental edits | Medium / High | Hysteresis, neutral rearm, confirmation, fallback |
| High memory overhead on modest PCs | Medium / High | Process-tree measurement, bounded buffers/history, benchmark first |
| Webcam variability | High / Medium | Calibration, device selection, diverse real-device testing |
| Save corruption or incompatible migrations | Low / High | Validated DTOs, atomic writes, recovery, migration fixtures |
| Scope bloat toward commercial painting software | High / Medium | MVP gates and separate v1/P2 admission |
| Installer security reputation or unsigned binary warnings | Medium / Medium | Transparent release notes, signing plan, checksums |
| Test mocks conceal real-world gesture issues | Medium / High | Human/device evaluations and labeled traces |
| Gesture fatigue or inaccessible assumptions | Medium / Medium | Short optional sessions, configurable controls, full conventional input |

---

## 13. Open architecture decisions (ADRs to write)

| ADR | Decision to finalize | Trigger |
|---|---|---|
| ADR-001 | Electron runtime and minimum supported Windows version | Phase 0 |
| ADR-002 | MediaPipe execution and packaged asset strategy | Offline proof |
| ADR-003 | Canvas 2D rendering and replay strategy | Renderer benchmark |
| ADR-004 | Temporal gesture state machine and thresholds | Calibration experiments |
| ADR-005 | Native file schema and atomic write protocol | Before persistence |
| ADR-006 | IPC security contract and file capability approach | Before privileged features |
| ADR-007 | State library and module boundary enforcement | Foundation |
| ADR-008 | Performance budgets and support hardware | Baseline measurements |
| ADR-009 | Layer compositing and migration | Post-MVP |
| ADR-010 | SVG/PDF fidelity and unsupported effects policy | v1 exports |

### Unresolved product questions

- Is the primary audience casual artists, educators, portfolio evaluators or gesture-first creators?
- Should Windows be the only supported production OS initially?
- Is a layered editor necessary at first public release or is a robust single-layer MVP sufficient?
- Should pressure be emulated from gesture geometry, or remain constant unless actual pen pressure is available? Default: constant for gestures.
- Is a public open-source license intended? Confirm before publishing code/assets.
- Should project history survive restarting? Default MVP: retain editable artwork; preserve full undo history only if approved.
- Which hardware and lighting conditions define official support? Determine from benchmarks and real user evaluation.

---

## 14. Initial implementation instructions

Start with EP-001 through EP-003 only. Produce a runnable desktop skeleton and an offline packaged camera/model spike. Do not build advanced art tools before the evidence for real-time tracking and packaged operation exists.

Implementation order:
1. Establish independently designed workspace shell, secure Electron configuration and CI.
2. Verify model/runtime licensing, local asset loading and permission handling.
3. Capture first CPU-only benchmark and document resource usage.
4. Implement deterministic gesture domain with simulated landmark traces.
5. Build mouse-first drawing/document engine, then connect the gesture adapter.
6. Deliver safe project I/O and export, and complete acceptance tests before expansion.

Each phase should remain buildable and testable. Commit logical changes, not artificial commit counts. Avoid implementing speculative infrastructure, unneeded databases or microservices. Do not report tests as passing without running them.

## 15. Release acceptance summary

The Doodlair MVP is acceptable when a user can install it, create a document, optionally enable and calibrate their webcam, draw and erase intentionally using one hand or ordinary input devices, undo/redo, save/reopen, recover an autosaved draft and export a PNG, with no internet connection and no accidental camera activation. The packaged application must pass documented security, performance, physical gesture and reliability checks on its declared baseline hardware.

**Document assumptions:** This PRD introduces a Windows-first, one-hand, single-base-layer MVP, a native local JSON file format, optional later SQLite gallery index, and provisional gesture/performance thresholds. These are proposed design decisions, not established requirements from the original Beyond the Brush project, measured benchmark values, or a promise of exact compatibility. Technical choices are subject to Phase 0 validation. No source code has been implemented by this document.
