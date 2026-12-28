# Hardware Benchmark Recording Template (NFR-01 – NFR-06)

Record measured baseline values on real hardware before claiming NFR targets as achieved.

| Field | Value |
|---|---|
| Date / Commit SHA | |
| Hardware Profile | (e.g., Intel Core i5-10400, RAM, Integrated/Discrete GPU) |
| OS Build | (e.g., Windows 11 Pro 24H2 x64) |
| MediaPipe Model Asset | `hand_landmarker.task` (float16) |
| Camera Resolution | `640×480 @ 30fps` |

## Measured Results

| Metric | Target | Measured | Notes |
|---|---|---|---|
| Cold startup to interactive canvas (10-run p95) | ≤ 5 s | | |
| Workspace canvas render FPS (1080p, 60s drawing) | 60 FPS | | |
| Vision worker processed FPS | 30 FPS | | |
| Gesture frame-to-preview p95 latency | ≤ 100 ms | | |
| Idle private working set memory | ≤ 500 MB | | |
| Active tracking + large drawing memory | ≤ 500 MB | | |
| 30-minute soak crash / leak check | 0 crashes | | |
