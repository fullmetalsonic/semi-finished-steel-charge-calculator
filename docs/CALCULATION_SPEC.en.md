# Calculation specification v0.1.16

## Inputs

| Name | Unit | Default | Constraint |
| --- | --- | ---: | --- |
| Pitch | seconds per charge | 88 | 1 or greater |
| Extra inspection | minutes | 0 | 0 or greater |
| Remaining material | charges | — | 0 or greater |
| Target finish time | 24-hour time | 18:25 | minutes in 5-minute steps |
| Alert threshold | charges | 100 | integer from 1 to 1,000,000 |

## One to three runs

Auto deduction starts on. Each run proceeds through production, inspection and changeover using the device clock. The calculator has no equipment connection. Pause deduction during stoppages and check actual quantities. Resuming preserves partial seconds.

A blank quantity in run 2 or 3 uses the preceding runs for the estimate. Runs from the first blank onward are excluded. Zero is an explicit quantity. If the first quantity is blank, the first pitch still gives an estimate.

Offset = work and inspection of preceding runs plus changeovers through this run. Capacity = floor((seconds until target − offset − remaining inspection in this run + partial pitch credit) / pitch), minimum zero. Earlier runs are capped at their remaining quantity. A target at or before now rolls forward one day.

Difference = required minus entered total. Positive means shortage. Multiply the absolute difference by 1.8 t and round to one decimal. Without a final quantity, show required tonnes instead.

## Alerts

- An alert is raised when alerts are on and the required charge quantity is above `0` and at or below the configured threshold.
- Turning on alerts while already at or below the threshold raises an alert immediately.
- Switch off and on to rearm for the same target.
- On first reaching the threshold, Android shows the in-app modal when open or requests a system heads-up alert in the background. It vibrates for 30 seconds without a warning sound, and resets the alert state when the required quantity rises above the threshold.
