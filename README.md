# 소재 잔량 계산기

제철소 작업 종료 시각에 맞춰 장입할 소재 수와 생산량을 계산하는 오프라인 우선 도구다.

## 빠른 사용

- 웹: `https://fullmetalsonic.github.io/sojae-remaining-calculator/`
- 다운로드: GitHub의 [최신 릴리스](https://github.com/fullmetalsonic/sojae-remaining-calculator/releases/latest)에서 수정된 HTML 또는 오프라인 ZIP을 받는다. Android APK와 Windows EXE는 현재 [v0.1.3 릴리스](https://github.com/fullmetalsonic/sojae-remaining-calculator/releases/tag/v0.1.3)를 사용한다.
- HTML: `sojae-remaining-calculator-v*.html`은 파일 하나만 내려받아 더블클릭하면 된다. 자세한 방법은 [오프라인 HTML 안내](docs/OFFLINE_GUIDE.md)를 참고한다.

## 1차 버전 구성

- `web/`: 반응형 React 웹 앱. 브라우저·GitHub Pages의 기준 소스.
- `android/`: 같은 웹 결과물을 포함하는 Android WebView 앱.
- `desktop/`: Windows EXE(Electron) 앱. 최소화 중 계산·창 제목 갱신을 지원.
- `docs/`: 디자인, 계산식, 릴리스 점검표.
- `scripts/`: 웹 빌드와 Android 자산 동기화.

## 실행

```powershell
cd web
npm install
npm run dev
```

## 계산 기준

- 기본 Pitch: 88초
- 기본 목표 종료: 18:25
- 목표 시간 분 단위: 5분
- 빠른 선택: 06:25, 18:25
- 1본: 1.8ton
- 알림: 켜기/끄기와 기준 본수를 설정 가능 (기본 100본). 기준 이하에서 켜도 즉시 팝업으로 확인하며, 같은 목표 종료 시각에는 한 번만 경고한다.

상세 계산식은 [docs/CALCULATION_SPEC.md](docs/CALCULATION_SPEC.md)를, UI 유지 기준은 [docs/DESIGN_SPEC.md](docs/DESIGN_SPEC.md)를 참고한다.

## 공개 사용

이 프로젝트는 [MIT License](LICENSE)로 공개한다. 현장 장입·설비 운전의 최종 판단은 현장 절차와 담당자의 확인이 우선한다.

## 주의

이 도구는 입력된 값으로 계산을 보조한다. 실제 장입·설비 운전 판단은 현장 절차와 담당자의 확인이 우선한다.
