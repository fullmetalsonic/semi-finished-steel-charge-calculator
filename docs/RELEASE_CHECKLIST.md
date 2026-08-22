# 공개 릴리스 점검표

## 소스와 웹

- [ ] `npm --prefix web run test:unit`
- [ ] `npm --prefix web run build`
- [ ] 휴대폰(360px), 태블릿(834px), PC(1440px)에서 입력·시간 선택·제목 갱신 확인
- [ ] 숨김 탭을 다시 열 때 즉시 재계산 확인
- [ ] `docs/design-qa.md`에서 P0/P1/P2 0건 확인

## Android

- [ ] `node scripts/sync-android-assets.mjs`
- [ ] `android` Debug APK 빌드
- [ ] 실제 기기에서 알림 권한, 포그라운드 알림, 절전 복귀 재계산 확인
- [ ] 릴리스 서명키는 저장소 밖의 안전한 위치에서 주입

## Windows

- [ ] `desktop` 의존성 설치
- [ ] `npm run dist:win`
- [ ] 최소화 중 제목의 필요 소재 수 갱신 확인
- [ ] PC 절전 복귀 뒤 즉시 재계산 확인

## 공개 배포

- [ ] README, LICENSE, 보안·면책 문구 점검
- [ ] GitHub Actions에서 웹/Android/Windows 산출물 빌드
- [ ] GitHub Pages URL, APK, EXE 버전과 설명 일치 확인
