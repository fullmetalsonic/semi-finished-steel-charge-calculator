# Calculation specification v0.1.14

## Inputs

| Name | Unit | Default | Constraint |
| --- | --- | ---: | --- |
| Pitch | seconds per charge | 88 | 1 or greater |
| Extra inspection | minutes | 0 | 0 or greater |
| Remaining material | charges | — | 0 or greater |
| Target finish time | 24-hour time | 18:25 | minutes in 5-minute steps |
| Alert threshold | charges | 100 | integer from 1 to 1,000,000 |

## One to three runs

Start offsets are measured in seconds from now. The first offset is zero. Each next offset adds the previous quantity × pitch and the intervening changeover in seconds. The expected finish includes extra inspection once, after the final run. Display times include seconds.

For a target at or before now, use the next day. Subtract inspection from the time to target. For each run, subtract its start offset, divide by pitch and round down, with a minimum of zero. Cap earlier runs at their entered quantities. Sum all runs to obtain required charges. Leave only the last quantity blank for demand only.

Difference = required minus entered total. Positive means shortage. Multiply the absolute difference by 1.8 t and round to one decimal. Without a final quantity, show required tonnes instead.

## Alerts

- An alert is raised when alerts are on and the required charge quantity is above `0` and at or below the configured threshold.
- Turning on alerts while already at or below the threshold raises an alert immediately.
- The web and Windows apps use the target date and time as the alert cycle ID, so each target time produces at most one alert.
- On first reaching the threshold, Android shows the in-app modal when open or requests a system heads-up alert in the background. It vibrates for 30 seconds without a warning sound, and resets the alert state when the required quantity rises above the threshold.
