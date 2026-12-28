# Physical Camera Usability & Gesture Acceptance Protocol (AT-10 / NFR-08 / NFR-09)

Because automated synthetic trace tests cannot verify physical lighting, skin-tone, lens distortion, or ergonomic fatigue, run this protocol manually on target Windows hardware before signing off an MVP release.

## 1. Pre-Conditions

- Clean packaged Doodlair build running offline (Wi-Fi/Ethernet disconnected).
- Standard 640×480+ RGB webcam.
- Record hardware CPU/RAM, webcam model, ambient lighting (bright/normal/dim), and dominant hand.

## 2. Test Scenarios

1. **Camera Opt-In & Shutdown:**
   - Launch app → confirm camera indicator reads `Camera Disabled` and webcam LED is off.
   - Click `Enable Camera` → grant consent → confirm webcam LED turns on and tracking reaches `Ready (Hover)`.
   - Click `Disable Camera` → confirm webcam LED turns off immediately and mouse/pen drawing continues cleanly.

2. **Calibration & Reach Mapping:**
   - Open `Calibrate` → select dominant hand (`Right` / `Left`) and mirrored setting.
   - Capture 5 open-hand samples, 5 pinch samples, and 4 comfortable reach corners.
   - Verify cursor covers full canvas without awkward wrist strain.

3. **Intentional Pinch Transitions (NFR-08):**
   - Perform 20 intentional pinch-draw-release cycles at 50–70 cm from camera.
   - Record true positives, missed pinches, and accidental drops. Target: ≥ 90% precision and recall.

4. **False Activation Observation (NFR-09):**
   - Perform 10 minutes of natural non-drawing hand movement (waving, resting, adjusting posture) while tracking is active.
   - Record unintended stroke count. Target: ≤ 1 unintended activation per 10 minutes.

5. **Tracking Loss & Recovery:**
   - Occlude hand or move out of frame mid-stroke → confirm active stroke ends immediately and cursor clears.
   - Re-enter frame while still pinching → confirm NO bridge stroke is drawn until fingers open cleanly.
