# Public release checklist

## Source and web

- [ ] Run `npm --prefix web run test:unit`.
- [ ] Run `npm --prefix web run build`.
- [ ] Verify input, time selection, and title updates at phone (360px), tablet (834px), and desktop (1440px) widths.
- [ ] Verify an immediately recalculated view after restoring a hidden tab.
- [ ] Confirm that `docs/design-qa.md` has no P0, P1, or P2 issues.

## Android

- [ ] Run `node scripts/sync-android-assets.mjs`.
- [ ] Build the Android Debug APK.
- [ ] On a physical device, verify notification permission, foreground notification, and recalculation after returning from sleep.
- [ ] Inject the release signing key from a secure location outside the repository.

## Windows

- [ ] Install desktop dependencies.
- [ ] Run `npm run dist:win`.
- [ ] Verify remaining-charge window-title updates while minimized.
- [ ] Verify immediate recalculation after the PC wakes from sleep.

## Public publishing

- [ ] Review README, license, security text, and operational disclaimer.
- [ ] Build web, Android, and Windows artifacts in GitHub Actions.
- [ ] Verify that the GitHub Pages URL, APK, EXE, version, and descriptions agree.
