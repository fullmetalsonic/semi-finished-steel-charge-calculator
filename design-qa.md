# Design QA — v0.1.11 layout correction

## Comparison target

- Source visual truth: user-provided PC capture before correction, `C:\Users\updat\AppData\Local\Temp\codex-clipboard-3bebd2b0-7465-4b0e-b6dc-d9f85687e649.png` (1409×918 px).
- Approved correction criteria: `docs/DESIGN_SPEC.md` v0.5 — local-time basis label, fixed-width `01·02·03`, aligned section 2/3 primary input and result-divider rows, one secondary-result scale, PC 3-column / tablet 2-column / phone 1-column reflow.
- Implementation evidence: `docs/images/audit-v0.1.11/23-empty-remaining-pc-ko.png`, `24-settings-vertical-pc-ko.png`, `26-settings-tablet-ko.png`, `27-settings-mobile-ko.png`, and `28-settings-mobile-en.png`.
- Density normalization: all captures were produced by the same Chrome headless capture flow at CSS window widths 1440px, 900px, and 390px; browser scrollbar/capture height accounts for the saved-pixel difference. Comparison uses content regions rather than browser chrome.
- State: pitch 88 seconds, extra inspection 0 minutes, remaining 120 pieces, target 18:25, alarm off, Korean and English.

## Comparison history

### Iteration 1 — blocked

- [P1] Section 3 target-finish control was shorter than the section 2 remaining-material control because `.time-picker button` had higher selector specificity than the shared 102px rule.
- [P1] Step markers were single digits and had unequal optical width.
- [P1] The header did not identify the local time basis.

### Fixes applied

- Used fixed-width `01·02·03` step markers and a fixed grid column.
- Added `현재 시각 (로컬 기준)` / `Current time (local)` beside the live clock.
- Explicitly applied the matching target-control height with `.time-picker .time-picker__trigger`, including the phone breakpoint.
- Aligned the section 2/3 input and divider rows.

### Iteration 2 — reviewed

- PC evidence `18-revision3-pc-ko.png`: sections 2 and 3 start their labels, 102px primary controls, and divider rows at matching positions. The required-charge number remains the sole largest value.
- Tablet evidence `20-revision3-tablet-ko.png`: setup is a compact top row; remaining material and target finish form comparable lower two-column panels without clipping.
- Phone evidence `21-revision3-mobile-ko.png` and `22-revision3-mobile-en.png`: all sections reflow into one column; Korean and English labels remain inside their controls and the local-time label remains visible.

### Iteration 3 — reviewed

- [P2] The setup controls were placed on one desktop row even though that made the narrow first column feel compressed and weakened the independent input sequence.
- Fix: the compact setup controls are vertical on desktop, while the wider tablet setup row and phone row remain side by side.
- The new-calculator default is an empty remaining-material field. `23-empty-remaining-pc-ko.png` confirms that the field is blank and the dependent remaining-time and expected-finish results show an em dash instead of a misleading value.
- `24-settings-vertical-pc-ko.png`, `26-settings-tablet-ko.png`, `27-settings-mobile-ko.png`, and `28-settings-mobile-en.png` confirm the intended responsive arrangement without overlap or clipping.

## Required fidelity surfaces

- Fonts and typography: PASS. Fixed-width numerals are used for step markers and all three secondary result values share one type-scale token. Required charges remain the only display-scale result.
- Spacing and layout rhythm: PASS. Section heading, primary-control, and result-divider rows follow the documented grid. Setup controls are vertical on desktop and use a compact row on tablet and phone. No cropped or overlapping text is visible in the captured widths.
- Colors and tokens: PASS. Amber, blue, and green remain limited to section roles and result roles; red remains reserved for alerts.
- Image quality and assets: N/A. This operational calculator uses no product images, illustrations, or decorative assets in the audited surface.
- Copy and content: PASS. The displayed clock explicitly states its local time basis in Korean and English. A new calculator starts with no remaining-material value.

## Evidence limits

- No pixel-perfect visual mock was supplied for the corrected layout; this QA verifies the user-approved audit criteria rather than claiming fidelity to the earlier, failed screenshot.
- Time-picker opening/selection behavior was not changed in this correction and was not manually re-exercised in this visual pass. Calculation, language, title-alert, static packaging, and responsive rendering were rechecked.

## Final result

passed
