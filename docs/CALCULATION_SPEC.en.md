# Calculation specification v0.1

## Inputs

| Name | Unit | Default | Constraint |
| --- | --- | ---: | --- |
| Pitch | seconds per charge | 88 | 1 or greater |
| Extra inspection | minutes | 0 | 0 or greater |
| Remaining material | charges | 120 | 0 or greater |
| Target finish time | 24-hour time | 18:25 | minutes in 5-minute steps |
| Alert threshold | charges | 100 | integer from 1 to 1,000,000 |

## Expected finish time from remaining material

```text
Remaining time (minutes) = remaining charges × pitch (seconds) ÷ 60 + extra inspection (minutes)
Expected finish time = current time + remaining time
```

Displayed hours and minutes are rounded down to the minute.

## Required charge quantity for the target finish time

```text
Available time (seconds) = target finish time - current time - extra inspection (minutes) × 60
Required charges = max(0, floor(available time ÷ pitch))
Additional production (tonnes) = required charges × 1.8
```

If the target time is the current time or earlier, it is interpreted as that time on the following day. Production is rounded to one decimal place.

## Alerts

- An alert is raised when alerts are on and the required charge quantity is above `0` and at or below the configured threshold.
- Turning on alerts while already at or below the threshold raises an alert immediately.
- The web and Windows apps use the target date and time as the alert cycle ID, so each target time produces at most one alert.
- On first reaching the threshold, Android shows the in-app modal when open or requests a system heads-up alert in the background. It vibrates for 30 seconds without a warning sound, and resets the alert state when the required quantity rises above the threshold.
