# Design specification v0.6

## Purpose

Enable a steel-mill operator to read and update the number of semi-finished steel charges required until the target finish time quickly. Numeric clarity and prevention of input errors take priority over decoration.

## Visual principles

- Use a light neutral-gray canvas, white working area, and thin 1px separators.
- Use blue-tinted charcoal, gray, and white for the normal screen. Avoid large areas of pure black.
- Use muted amber for setup, blue for remaining material and expected finish, and green for the target-finish result in section headings, small numbers, and divider rules.
- Use blue for the editable remaining-material input and remaining time, amber for expected finish, deep green for final required charges and additional production, and red only for alerts.
- Large values use a numeric font with a standard zero glyph and tabular number width. Units remain smaller and clearly attached.
- Do not use shadows, stacked cards, gradients, or decorative icons.
- Keep the header subtitle to one operational sentence. Do not show non-decision information such as on-device processing.
- Show `Current time (local)` beside the header clock so the operator can immediately identify the time basis for every calculation.

## Layout and hierarchy

- Align every calculation-section heading to its content's left edge. Use one thin, low-saturation rule in that section's color and keep the heading-to-rule gap compact.
- Show `01`, `02`, and `03` as bold fixed-width 20px numerals in the section color, not circular badges. Every step marker takes the same two-digit width and separates sections without becoming larger than the title.
- Display remaining time and expected finish in the same `HH:MM` 24-hour format, numeric font, and size. Use blue for remaining time and amber for expected finish; do not repeat explanatory helper text under those two values.
- Reserve the largest number for required charges. Remaining time, expected finish, and additional production use the same secondary-result number scale; distinguish them only with blue, amber, and green.
- On desktop, align the labels, top edges, heights, and result-divider rows of the section 2 remaining-material input and section 3 target-finish input. Keep the two smaller setup inputs separate vertically so each can be read and edited independently. Tablets and phones may place them on one row to use the available width efficiently.

## Information architecture

1. Setup: pitch in seconds and extra inspection in minutes.
2. Remaining material and expected finish: editable remaining charge count, calculated remaining time, and expected finish time.
3. Charge quantity until the target finish: editable target finish time, required charge quantity, and additional production.

On desktop, the headings, section numbers, and rules share an alignment line, and the primary inputs and result dividers in sections 2 and 3 share corresponding rows. On tablets, setup occupies the first two columns and the other information uses two columns. On phones, all three sections stack in one column.

## Time selection

- Use a 24-hour clock.
- The default is `18:25`.
- Only 5-minute intervals are selectable.
- The two presets are `06:25` and `18:25`.
- Desktop uses a field-adjacent popup, tablets use a wider popup, and phones use a bottom selection sheet.

## Dynamic title

- Korean uses `필요 소재 수 : {quantity}본 | 소재 잔량 계산기`; English uses `Required charges: {quantity} | Steel Charge Calculator`.
- The web app updates the browser-tab title and recalculates when it becomes visible again.
- The Windows EXE updates its window title and continues calculating while minimized.
- When a threshold alert is active, the PC HTML tab alternates the red and yellow material-check titles every 0.8 seconds. The standalone HTML does not request browser-notification permission or send a Windows system notification.

## Language

- The default follows the device's first system language: `ko`, `zh`, `id`, and `hi` select Korean, Simplified Chinese, Indonesian, and Hindi respectively; every other language selects English.
- The footer selector offers System default, Korean, English, Simplified Chinese, Indonesian, and Hindi. Its choice stays only in that device's local storage, and a manual choice takes precedence over the system default.
- Browser-tab titles, Windows EXE and alert-window titles, and Android foreground and popup notifications use the same selected language as the screen.
- Numeric and duration labels follow the selected language, while the calculation and 24-hour time selection stay unchanged.
- The public-source country scope and the limit of proactive India support are recorded in [Language support and research scope](LANGUAGE_SUPPORT.md).

## Alert settings

- Keep alerts separate from the three calculation sections as one supporting row under the results.
- Only expose a numeric threshold and an `Alert settings` toggle. The default threshold is `100` charges and the minimum is `1`. Gray with the thumb on the left means off; green with the thumb on the right means on, so the state is not confused with a text-button action.
- On desktop and tablet, explanation stays left and input/toggle stay right. On phones, controls appear below the explanation.
- Only start the Android foreground service while alerts are on, so its status and alert appear in the phone notification drawer. Turning on alerts below the threshold alerts immediately. Turning alerts off stops the service and immediately removes its status and alert notifications.
- When the Android app is visible, it shows the in-app modal. In the background, it requests a heads-up alert when Android permission and device settings allow it, then repeats a 0.35-second vibration followed by a 0.65-second pause for 30 seconds with no warning sound. Android 13+ asks for notification permission only once, when alerts are first enabled.
- The Windows EXE shows an in-app modal and requests window restore, focus, taskbar flashing, and a separate foreground alert window when the threshold is reached. Confirming either the in-app modal or the separate alert window stops flashing.
- The modal contains only the target finish time, configured threshold, and current required charge quantity.

## App icon

- The launcher icon uses the approved concept: a deep emerald background, a semi-finished steel billet, a small clock, and an orange heat source. Clock marks appear once at 12, 3, 6, and 9 o'clock.
- The raster source is placed inside the safe area of the Android adaptive icon. A separate monochrome icon follows Android status-bar rules for notifications.
