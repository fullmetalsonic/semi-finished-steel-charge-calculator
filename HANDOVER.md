# 소재 잔량 계산기 인수인계

> 이 문서는 append-only 기록이다. 기존 기록을 수정하거나 삭제하지 않고, 작업·결정·검증·미해결 사항을 날짜순으로 끝에 추가한다.

## 2026-08-22 - APK 분석 및 재구축 기획

### 현재 파일과 확인된 상태

- 작업 폴더에는 원본 소스가 없고 `잔량계산기 v5.apk`만 있다.
- APK SHA-256: `606011697EF39DBECC2CAA4F91C1679A35B143C1A494A1EDB6258972AC6CD31E`.
- APK은 Android WebView 래퍼이며, 핵심 화면·CSS·계산 로직은 APK 내부 `assets/index.html` 한 파일에 있다.
- Android 부분은 WebView와 포그라운드 알림 서비스를 담당한다. 서비스는 약 2초 주기로 필요한 소재 수를 계산해 알림을 갱신한다.
- 기존 APK의 Kotlin/Java 원본 Gradle 프로젝트와 서명키는 복원할 수 없다. 공개 배포용 Android 프로젝트는 새로 구성해야 한다.
- 현재 Git 저장소와 공개 URL은 없다. 아직 파일 생성, 소스 재구축, GitHub 등록, 웹 배포, APK/EXE 빌드는 시작하지 않았다.

### 기존 계산 기능

- `잔량(본수) × Pitch(초) + 추가 점검(분)`으로 잔여 시간과 종료 예정 시각을 산출한다.
- 목표 종료 시각에서 추가 점검 시간을 제외한 뒤 Pitch로 나누고 내림해 `필요 소재 수`를 산출한다.
- 추가 생산량은 `필요 소재 수 × 1.8 ton`이다.
- 필요 소재 수가 100본 이하가 되면 알람을 낸다.

### 승인된 UI·동작 방향

- 용도: 제철소 작업자가 목표 종료 시간까지 장입할 소재 수를 빠르게 확인하는 계산기.
- 화면은 휴대폰·태블릿·PC 폭에 맞춰 자동 재배치한다.
  - 휴대폰: 한 열, 큰 입력과 결과 중심.
  - 태블릿: 입력과 결과를 두 열로 배치.
  - PC: 기준 / 현재 잔량 / 작업 종료의 세 열 비교 구조.
- 디자인은 밝은 산업용 작업 화면, 얇은 구분선, 역할색(기준=주황, 현재=파랑, 결과=초록), 큰 고정폭 숫자를 사용한다. 과도한 카드·그림자·AI 대시보드 느낌은 피한다.
- PC 세 열의 1·2·3번 섹션 제목과 밑줄은 같은 기준선에 맞춘다.
- 2번 `잔량(본수)`는 사용자가 직접 수정하는 숫자 입력이다. 입력 즉시 아래의 `잔여 시간`과 `종료 예정 시간`을 다시 계산해 보여 준다.
- 3번 `목표 종료 시각`은 24시간제다. 기본값은 `18:25`이고, 분 선택은 5분 단위(`00`~`55`)다.
- 목표 시간 빠른 선택 프리셋은 `06:25`, `18:25` 두 개만 둔다.
- 목표 시간 선택 UI는 일반 HTML 드롭다운이 아니라 시간·분을 명확히 고르는 전용 선택창으로 만든다. PC는 팝업, 태블릿은 넓은 팝업, 휴대폰은 하단 선택창을 사용한다.

### 창 제목과 백그라운드 갱신 정책

- Windows EXE 제목은 `필요 소재 수 : {수량}본 | 소재 잔량 계산기`로 계산값이 바뀔 때 갱신한다. 작업표시줄 창 미리보기와 제목에도 반영된다.
- 웹판 탭 제목도 같은 형식으로 갱신한다.
- 일반 브라우저의 숨김/최소화 탭은 브라우저 절전 정책 때문에 지속적인 초 단위 갱신을 보장할 수 없다. 다시 보이거나 포커스를 받을 때는 실제 현재 시각 기준으로 즉시 재계산한다.
- EXE는 Electron의 백그라운드 타이머 제한 해제와 시스템 절전 복귀 재계산을 적용해, 창이 최소화된 동안에도 계속 갱신한다. PC 자체가 절전 상태인 동안에는 실행할 수 없으며, 복귀 즉시 현재 시각으로 재계산한다.

### 권장 소스 구조 (미생성)

```text
web/                 # 브라우저에서 바로 실행하는 반응형 앱
  styles/            # 디자인 토큰과 반응형 레이아웃
  js/                # 계산, 상태, 시간 선택, 제목 갱신, 화면 연결을 분리
android/             # WebView, Android 알림, APK 빌드
desktop/             # Electron Windows EXE, 백그라운드 갱신
docs/                # 디자인 명세와 계산 명세
scripts/             # 웹 자산 동기화 및 검증
```

### 사용자 작업 방식 지시

- 실제 생성 작업(파일 생성·수정, 빌드, 패키징, 배포, GitHub 등록) 직전에 반드시 사용자에게 승인을 받는다.
- 이후의 주요 결정, 구현/수정 내역, 검증 결과, 미검증·미해결 사항은 이 파일 맨 끝에 누적 기록한다.

### 다음 작업 전 확인할 사항

- 소스 생성 단계에 대한 별도 승인을 받은 뒤에만 모듈형 웹 소스, Android 프로젝트, Electron 프로젝트를 만든다.
- Android 실기기 및 Windows EXE 최소화 상태에서의 실제 갱신은 구현 후 각각 검증해야 한다.

## 2026-08-22 - 인수인계 기록 체계 초기화

- `HANDOVER.md`를 생성하고, 지금까지의 APK 분석·디자인 결정·백그라운드 갱신 조사 결과를 기록했다.
- `AGENTS.md`에 이후 작업 종료 시 이 문서로의 append-only 기록과 실제 생성 작업 전 사용자 승인 규칙을 추가했다.

## 2026-08-22 - `소재잔량계산기-18.html` 백그라운드 갱신 코드 검토

### 확인한 추가 코드

- 기존 APK에서 없던 `navigator.locks.request()` 기반 무한 ticker가 추가되어 있다. 200ms `setTimeout()` 루프 안에서 매초 `updateClock()`과 전체 계산을 호출한다.
- 계산 결과에 따라 브라우저 탭 제목을 `필요 소재 수: {수량}본` 또는 경고 제목으로 바꾸는 코드가 추가되어 있다.

### 판단

- Web Locks API의 용도는 동일 출처 탭·워커 사이의 공유 자원 사용 순서를 조정하는 것이며, 브라우저의 숨김 탭 타이머 스로틀링을 해제하는 기능이 아니다.
- 따라서 이 파일의 `navigator.locks` 사용은 최소화·백그라운드 상태에서 `setTimeout()`을 계속 실행하도록 보장하지 못한다. 오히려 200ms 폴링도 일반 타이머와 동일하게 스로틀링 대상이다.
- `visibilitychange`, `focus`, `pageshow`에서 즉시 재계산하는 처리가 없어, 숨김 탭이 복귀한 직후에도 다음 제한된 타이머 실행까지 값과 제목이 늦게 갱신될 수 있다.
- 일반 웹 브라우저판은 복귀 즉시 현재 시각으로 재계산하는 방식으로 보정하고, 최소화 상태의 지속 갱신 보장은 Windows EXE에서 Electron의 백그라운드 스로틀링 제어와 네이티브 타이머로 제공한다.
- 이 검토는 읽기 전용으로 수행했으며, 해당 HTML 파일은 수정하지 않았다.

## 2026-08-22 - v0.1.0 모듈형 1차 버전 생성 및 검증

### 생성한 구조

- `web/`: Vite 기반 반응형 웹 화면. 계산 도메인(`src/domain`), 저장 상태 훅(`src/hooks`), 입력·지표·시간 선택 컴포넌트(`src/components`), 디자인 토큰·반응형 스타일(`src/styles`)을 분리했다.
- `android/`: WebView, Android 브리지, 포그라운드 알림 서비스를 분리한 Android 프로젝트와 Gradle Wrapper를 생성했다.
- `desktop/`: Electron 메인/프리로드와 Windows NSIS 설치 패키지 설정을 분리했다. 웹 번들은 패키징 시 Electron 리소스(`resources/web`)에 포함한다.
- `docs/`: 계산 명세, 디자인 명세, 공개 릴리스 점검표, 디자인 QA를 작성했다.
- `scripts/`: 웹 프로덕션 빌드와 Android 자산 동기화 스크립트를 분리했다.

### 반영한 기능

- 기본 목표 시각은 `18:25`, 분 단위는 5분, 빠른 선택은 `06:25`·`18:25`만 제공한다.
- 잔량은 직접 숫자 입력이며, 잔여 시간과 종료 예정 시각을 즉시 다시 계산한다.
- PC 3열 / 태블릿 2열 / 휴대폰 1열 반응형 레이아웃을 구현했다. 세 섹션의 제목과 밑줄 기준선을 맞췄다.
- 웹 탭 제목과 Electron 창 제목을 `필요 소재 수 : {수량}본 | 소재 잔량 계산기`로 갱신한다.
- 브라우저 복귀(`focus`, `pageshow`, `visibilitychange`)와 Electron 절전 복귀에서 현재 시각 기준으로 재계산한다. Electron에는 `backgroundThrottling: false`를 적용했다.

### 실제 검증 결과

- 웹 계산 단위 테스트: 3개 PASS.
- 웹 프로덕션 빌드 및 Sites Worker 테스트: 4개 PASS.
- 1440px PC, 834px 태블릿, 390px 휴대폰에서 UI 캡처·상호작용 확인: PASS. 콘솔 오류 0건.
- Android 웹 자산 동기화: PASS.
- Android `:app:assembleDebug`: PASS. 결과물 `android/app/build/outputs/apk/debug/app-debug.apk` 생성.
- Windows `npm run dist:win`: PASS. 설치 파일 `desktop/release/소재 잔량 계산기 Setup 0.1.0.exe` 생성. 웹 번들이 `win-unpacked/resources/web`에 포함된 것을 실제 목록으로 확인했다.

### 검증 한계 및 다음 단계

- Windows EXE를 실제 실행해 최소화 상태의 작업표시줄 제목 갱신·절전 복귀를 아직 확인하지 않았다.
- Android 실기기에서 알림 권한·포그라운드 알림·절전 복귀를 아직 확인하지 않았다.
- Windows 설치 파일과 Android APK는 디버그/무서명 상태이며, 공개 GitHub Release 전에는 릴리스 서명·실기기 검증·라이선스/보안 문서·CI를 추가해야 한다.
- Android SDK의 기존 `android-37.0` 폴더명 호환 문제를 조사하는 과정에서 `C:\\Users\\updat\\AppData\\Local\\Android\\Sdk\\platforms\\android-37` 호환 Junction을 생성했다. 최종 빌드는 공식 `android-35` 플랫폼으로 통과했으며, Junction 정리는 권한 제약으로 이 작업에서 수행하지 못했다.

## 2026-08-22 - v0.1.0 최종 빌드 재검증

- Android Lint에서 발견한 불필요한 API 분기를 제거하고, JavaScript 허용 근거(앱 포함 `file:///android_asset` 번들만 로드)를 코드에 명시했다.
- `:app:assembleDebug :app:lintDebug` 재실행 결과: BUILD SUCCESSFUL, Lint `No issues found`.
- Debug APK SHA-256: `096878E5271130E036296ACFFA725FD2F933FDE44E799BEE31CB7D8DBE838B62` (93,824 bytes).
- Windows NSIS 설치 EXE SHA-256: `E0FF2811BC6B92D27D6D4D7B8704D294AED52B08C209DE46186E3D6ADC9FFD9C` (87,699,527 bytes).
- Electron 패키지 내부의 `resources/web/index.html` 및 CSS/JS 번들 포함을 재확인했다.
- 이 폴더에는 아직 `.git` 저장소가 없으므로 GitHub 원격 등록·공개 URL 배포는 수행하지 않았다.

## 2026-08-22 - Android SDK 설치 원인 정정

- `C:\\Users\\updat\\AppData\\Local\\Android\\Sdk\\platforms\\android-37.0`은 사용자가 공식 사이트에서 잘못 설치한 결과가 아니다. Android 17(API 37) 미리보기 계열 SDK의 표기다.
- 빌드 실패 원인은 해당 SDK가 아니라, 프로젝트의 AGP 8.7.3이 API 37을 공식 지원하지 않는 호환성 문제였다.
- 이후 이 PC의 안정 빌드에는 공식 설치된 `android-35`와 `build-tools/35.0.0`, `compileSdk 35`를 우선 사용한다. API 37이 필요할 때만 Android Studio·AGP를 함께 지원 버전으로 올린다.

## 2026-08-22 - Android v0.1.0 아이콘 및 흰 화면 증상 접수

- 사용자 기기 화면에서 런처 아이콘이 기본 정보 아이콘처럼 표시되고, 실행 시 흰 화면이 나온다고 보고됐다.
- 아이콘 원인은 확정: `AndroidManifest.xml`과 포그라운드 알림이 `@android:drawable/ic_dialog_info` 임시 기본 아이콘을 사용한다.
- 흰 화면의 가장 유력한 원인은 `file:///android_asset/index.html` 방식이다. 현재 웹 번들은 JavaScript/CSS 하위 자원을 가진 모듈형 Vite 결과물이며, Android 공식 문서는 `file://`를 opaque origin으로 분류하고 `WebViewAssetLoader` 기반 HTTPS 로컬 자산 제공을 권장한다.
- 이 PC에서는 ADB 연결 기기가 없어 Logcat으로 실제 WebView 오류를 아직 확정하지 못했다. 원인 검증에는 USB 디버깅 연결 후 재현·Logcat 확인이 필요하다.
- 아직 코드·아이콘 자산은 수정하지 않았다. 사용자 승인 뒤 `WebViewAssetLoader` 전환, 오류 표시/콘솔 기록, 별도 적응형 런처 아이콘 제작을 수행한다.
- 사용자 추가 확인: 포그라운드 알림에는 계산 결과가 정상 표시된다. 따라서 Android 서비스·계산·알림 채널은 실행 중이며, 장애 범위는 `MainActivity`의 WebView 화면 로드로 한정된다.

## 2026-08-22 - Android v0.1.1 WebView·아이콘 수정

- 사용자 승인 후 WebView 로드를 `file:///android_asset/index.html`에서 `WebViewAssetLoader`의 `https://appassets.androidplatform.net/assets/index.html` 방식으로 교체했다. 파일 URL 권한을 열지 않고 `setAllowFileAccess(false)`·`setAllowContentAccess(false)`를 유지한다.
- `androidx.webkit:webkit:1.17.0`을 추가하고, JavaScript 콘솔은 Logcat `SojaeCalc` 태그에 기록한다. 메인 자산 로드 실패나 렌더러 종료 때는 흰 화면 대신 재실행 안내를 표시한다.
- 기본 `ic_dialog_info`를 제거하고, 초록 배경의 소재 블록·시계 적응형 런처 아이콘 및 단색 알림 아이콘을 추가했다. Android 13 이상에서는 단색 테마 아이콘도 제공한다.
- 앱 버전을 `0.1.1`(versionCode 2)로 올렸다.
- `:app:assembleDebug :app:lintDebug` 실행 결과: BUILD SUCCESSFUL, 오류 0건. 삭제된 `mipmap-anydpi-v26`의 빈 로컬 폴더 때문에 ObsoleteSdkInt 경고 1건만 남아 있다. 새 Git 저장소에는 빈 폴더가 포함되지 않는다.
- `aapt dump badging`으로 APK가 `res/mipmap-anydpi-v33/ic_launcher.xml`을 앱 아이콘으로, 프로젝트 `ic_stat_sojae`를 알림 아이콘으로 포함한 것을 확인했다.
- ADB 연결 기기는 없어서 새 APK의 실제 휴대폰 화면·Logcat 검증은 아직 수행하지 못했다.
- WebView 렌더러 종료 뒤 뒤로가기 동작도 안전하게 처리하도록 종료된 WebView 참조를 비우고 null 검사를 추가했다.
- 최종 Debug APK SHA-256: `2B3A893E287C16B331686DD8739889B9420C5B9F1DABE6BCA291944BD34F42C4`.

## 2026-08-22 - 런처 아이콘 후속 시안

- 사용자가 화면 로드 정상 확인 후 기존 벡터 아이콘의 디자인 변경을 요청했다. 아직 앱에 적용하지 않고 비교용 시안 3개를 만들었다.
- 시안 A: 현장 소재(빌릿)와 시계. 현장 맥락은 강하지만 작은 아이콘에서 세부 묘사가 많다.
- 시안 B: 적층 소재와 작은 시계. 계산·잔량 흐름을 가장 간결하게 표현해 런처 축소에 유리하다.
- 시안 C: 게이지와 소재. 시간 감각은 강하지만 속도계처럼 보일 가능성이 있다.
- 사용자의 선택 뒤에만 선택 시안을 Android 아이콘 자산으로 변환·적용한다.

## 2026-08-22 - v0.1.2 선택 아이콘·알림 기준 설정 반영

### 반영 내용

- 사용자가 선택한 첫 번째 시안(짙은 에메랄드 바탕의 소재 빌렛·시계·주황 열원)을 래스터 런처 아이콘으로 반영했다. 원본은 `android/app/src/main/res/drawable-nodpi/ic_launcher_bitmap.png`에 두고, 적응형 아이콘에는 8dp 안전 여백을 적용했다.
- 상태 표시줄 알림 아이콘은 기존 단색 `ic_stat_sojae`를 유지했다. 런처 아이콘의 색상·그림과 상태 표시줄 아이콘의 규칙을 혼용하지 않는다.
- 하단 알림 영역을 `알림 기준 본수`와 `알림 켜짐/꺼짐`만 가진 보조 설정으로 정리했다. 기본 기준은 100본이며 1~1,000,000본만 허용한다.
- 알림을 켠 상태에서 계산된 필요 소재 수가 설정 기준 이하일 때만 브라우저 알림 경고와 Android 포그라운드 알림 경고가 동작하도록 기준값을 연동했다. 알림이 꺼져 있으면 경고 상태를 만들지 않는다.
- PC·태블릿에서는 설명 왼쪽/입력·토글 오른쪽, 휴대폰에서는 설명 아래 한 줄로 전환한다. 이 변경은 1·2·3 섹션 제목·밑줄 기준선을 변경하지 않는다.

### 실제 검증 결과

- 웹 계산 단위 테스트: 4개 PASS. 알림 기준의 소수점 내림, 0·잘못된 값의 기본값 복원, 최대값 제한을 확인했다.
- 웹 프로덕션 빌드 및 Sites Worker 테스트: 4개 PASS.
- 로컬 프로덕션 화면에서 1440px PC와 390px 휴대폰 레이아웃, 기준값 80본 입력, 알림 켜기/끄기, 100본 복원을 확인했다. 콘솔 오류는 0건이었다.
- Android 웹 자산 동기화: PASS. `:app:assembleDebug :app:lintDebug`: BUILD SUCCESSFUL, 오류 0건. 빈 로컬 리소스 폴더와 래스터 아이콘 형식에 대한 Lint 안내 2건은 남지만 Git에는 빈 폴더가 포함되지 않으며, 선택한 래스터 아이콘 사용에 따른 비기능 경고다.
- Windows `npm run dist:win`: PASS. 새 설치 파일을 생성했고 Electron 패키지 안에 최신 웹 번들이 포함된 것을 확인했다.
- Debug APK SHA-256: `F1A77C33EB44E8D5FD1F7963A3732B2EADFFB20E0B9B7FEA668C666FEB43A179`.
- Windows 설치 EXE SHA-256: `35FB749635D806FF7EAEA8527D5C12154FA086102F6CB118286D16CCD56D57A5`.

### 남은 검증

- ADB 연결 기기가 없어 새 APK의 실제 런처 아이콘, 기준값 변경 후 포그라운드 알림, 절전 복귀 갱신은 아직 검증하지 못했다. 이전 v0.1.1에서는 사용자가 WebView 화면이 정상으로 보인다고 확인했다.

## 2026-08-22 - v0.1.2 Windows 아이콘 패키징 후속 검증

- 사용자가 선택한 아이콘을 Android에만 넣지 않고 Windows 설치 파일·바로가기에도 적용했다. `scripts/generate-windows-icon.ps1`이 같은 PNG 원본을 256px ICO로 생성하고, `desktop/package.json`의 `dist:win` 작업이 이를 먼저 실행한다.
- 첫 ICO는 1,024px PNG를 ICO에 그대로 넣어 NSIS가 `invalid icon file size`로 거부했다. 소스 이미지를 256px로 리사이즈한 표준 ICO 생성으로 교체했고, 이후 NSIS 패키징은 성공했다.
- 최종 Windows 설치 EXE SHA-256: `5C1E6CFA12E4A5F9C5F78A82ABE41EAC7E74C7D1BFA0F8EB0F239D2C962EFE4D` (87,722,085 bytes). Electron의 기본 아이콘 경고는 재발하지 않았다.
- 패키지 내부 `resources/web/assets/index-B30Q9FdU.js`에서 최신 웹 번들 포함을 다시 확인했다.

## 2026-08-22 - v0.1.3 강제 경고 팝업·중복 방지·시계 눈금 보완

### 반영 내용

- 경고 판단을 `web/src/domain/alarm.js`로 분리했다. 알림이 켜져 있고 필요 소재 수가 기준 이하(0본 초과)면 즉시 경고하며, 목표 종료 날짜·시각을 경고 회차 ID로 사용한다.
- 같은 목표 종료 시각의 경고 ID는 로컬 상태에 기록해 앱 새로고침·재실행 뒤에도 중복 팝업을 막는다. 목표 종료 시각이 바뀌거나 다음 날이 되면 새 회차다.
- `web/src/hooks/useAlarmAlert.js`가 경고 상태를 관리하고, `web/src/components/AlarmDialog.jsx`가 목표 종료 시각·설정 기준·현재 필요 소재 수·확인 버튼만 담은 모달을 표시한다.
- Windows EXE는 팝업을 만들 때 `desktop:raise-alarm` IPC로 최소화 창을 복원하고, 창 표시·포커스 요청·작업표시줄 점멸을 수행한다. 확인 버튼 또는 알림 끄기는 점멸을 중단한다. Windows 토스트 알림은 보조 수단으로 유지했다.
- 아이콘 원본의 10~11시 방향 이중 대각선 눈금을 제거하고, 12·3·6·9시 네 방향 단일 눈금으로 수정했다. 내장 이미지 생성 도구의 제한 편집을 사용했으며, 최종 원본은 `android/app/src/main/res/drawable-nodpi/ic_launcher_bitmap.png`에 반영했다.

### 실제 검증 결과

- 웹 단위 테스트: 5개 PASS. 기존 계산·기준 정규화에 더해 즉시 경고, 동일 회차 중복 방지, 알림 꺼짐·기준 초과 조건을 검증했다.
- 웹 프로덕션 빌드 및 Sites Worker 테스트: 4개 PASS.
- 로컬 프로덕션 화면에서 필요 소재 수 2본/기준 100본으로 알림을 켜자마자 모달 표시를 확인했다. 확인 버튼으로 모달이 닫히고, 같은 목표 시각으로 새로 열어도 재표시되지 않는 것을 확인했다.
- Android `:app:assembleDebug :app:lintDebug`: BUILD SUCCESSFUL. v0.1.3(versionCode 4) Debug APK SHA-256: `C1A666A23725D5CCA5261DB9C530BC642D2B53C62C6D71835A994345BD2AD975`.
- Windows `npm run dist:win`: PASS. v0.1.3 설치 EXE SHA-256: `D782C02ABC50C47ABC88822522E7D0E91C3B3DC2FBA41354E1CD4076746731DE`. 새 웹 번들 `index-CTBLLTXb.js`와 CSS가 `win-unpacked/resources/web`에 포함된 것을 확인했다.
- `desktop/main.cjs`·`desktop/preload.cjs` 구문 검증: PASS. Electron 기본 아이콘 경고 없이 Windows 아이콘 포함 패키지가 생성됐다.

### 남은 검증

- 새 EXE를 실제 Windows에서 최소화한 뒤 기준 도달 시 창 복원·포커스·점멸과 Windows 집중 지원 상태별 토스트 표시를 확인해야 한다.
- ADB 연결 기기가 없어 새 APK의 시계 눈금, 앱 내 팝업, Android 포그라운드 알림·진동은 아직 실기기 검증하지 못했다.

## 2026-08-22 - v0.1.3 공개 배포 구조 준비

### 공개 범위와 배포 경로

- 사용자가 GitHub 공개 업로드와 즉시 접속 가능한 사이트 구성을 승인했다. 공개 저장소 이름은 `fullmetalsonic/sojae-remaining-calculator`, 라이선스는 MIT로 정했다.
- GitHub Pages는 `main` 브랜치 푸시 때 `web/dist/client`를 배포하도록 `.github/workflows/pages.yml`에 구성했다. 예정 주소는 `https://fullmetalsonic.github.io/sojae-remaining-calculator/`이다.
- 기존 참고 파일 `잔량계산기 v5.apk`, `소재잔량계산기-18.html`과 원격 첨부 폴더는 저작권·배포 권한을 확인하지 않았으므로 공개 저장소에서 제외했다. 이번 프로젝트가 새로 만든 소스와 빌드 산출물만 공개한다.

### 오프라인 배포물

- `scripts/build-standalone-html.mjs`가 Vite 결과물의 CSS·JavaScript를 하나의 HTML에 인라인으로 묶는다. 따라서 `release-assets/sojae-remaining-calculator-v0.1.3.html`은 인터넷·서버·별도 폴더 없이 더블클릭으로 실행할 수 있다.
- `scripts/package-offline-zip.ps1`은 위 HTML 하나만 넣은 ZIP을 만든다. `web/package.json`의 `npm run build:offline`으로 웹 빌드, 단일 HTML, ZIP을 순서대로 다시 만들 수 있다.
- `docs/OFFLINE_GUIDE.md`에 HTML·ZIP 사용법과 로컬 브라우저 제한을 기록했다. 브라우저에서는 탭 제목을 갱신하고, 최소화 창을 강제로 앞으로 가져오는 경고는 Windows EXE에서만 가능하다.

### 검증 결과

- `npm run build:offline`: PASS. 단일 HTML·ZIP 생성 성공.
- 단일 HTML에 `assets/` 외부 참조가 남지 않은 것, ZIP에 HTML 하나만 든 것, 인라인 JavaScript 구문 검사를 확인했다.
- 이 환경의 브라우저 보안 정책은 `file://` URL 직접 열기를 차단하므로, 더블클릭 실행 화면의 실제 브라우저 검증은 수행하지 못했다. 우회하지 않았으며 정적 독립성·구문 검사로만 확인했다.
- v0.1.3 배포 파일의 최종 해시는 GitHub Release 업로드 직전에 다시 확인한다. 실제 공개 저장소·Pages 배포·Release 생성 결과는 완료 뒤 이 문서에 추가 기록한다.

## 2026-08-22 - v0.1.3 공개 배포 완료

- 공개 저장소: `https://github.com/fullmetalsonic/sojae-remaining-calculator` (public, `main`).
- GitHub Pages: `https://fullmetalsonic.github.io/sojae-remaining-calculator/`. 첫 실행은 Pages 사이트 미활성화로 `configure-pages`에서 실패했으나, GitHub Pages API로 빌드 방식을 `workflow`로 활성화한 뒤 재실행했다. 재실행 워크플로 `32544170316`은 모든 단계 성공했고, HTTPS 주소에서 HTTP 200·문서 제목·앱 루트 요소를 확인했다.
- GitHub Release: `v0.1.3` (`https://github.com/fullmetalsonic/sojae-remaining-calculator/releases/tag/v0.1.3`). 독립 HTML, 오프라인 ZIP, Android Debug APK, Windows 설치 EXE를 모두 업로드했다.
- 업로드 직전 SHA-256: HTML `9BD91E00B0BA2EA4806E8583C8558F3B1EB73D07413ECECA826A39C8096B99D4`, ZIP `D396FCE399B1CEE52FB2DFA0F7275A0E6D443C96CF7774943A74B7557E61F9EC`, APK `EEABD1C16621164FBB4158726467F2A70F193824FC348D11191AE81FEDC6936F`, EXE `F10C2AAACCDE6B9ADD5643B54D0A707F38EA38B1828D9FA74AC96F40CEB25F89`.
- 주의: APK는 Debug 서명본이며, Windows EXE는 코드 서명되지 않아 SmartScreen 경고가 표시될 수 있다. 실기기 Android와 실제 최소화된 Windows EXE의 동작 검증은 계속 남아 있다.

## 2026-08-22 - v0.1.4 오프라인 HTML 빈 화면 수정

- 사용자 재현으로 v0.1.3 오프라인 ZIP의 단일 HTML이 Chrome `file://` 실행에서 빈 화면임을 확인했다. ZIP에 HTML 하나만 있는 것은 CSS·JavaScript를 HTML에 인라인한 정상 구조였으며, `assets` 폴더 누락이 원인은 아니다.
- 원인은 `scripts/build-standalone-html.mjs`가 Vite의 `<script type="module">`을 일반 `<script>`로 바꾼 것이었다. 일반 스크립트는 `#root` 요소가 파싱되기 전에 실행되어 React 화면을 붙이지 못한다.
- 생성기는 인라인할 때도 `type="module"`을 유지하도록 수정했다. `RELEASE_VERSION` 환경 변수로 오프라인 패키지 파일명만 별도 지정할 수 있게 했고, ZIP 생성 스크립트도 같은 버전을 사용한다. 웹사이트·Android APK·Windows EXE 코드는 변경하지 않았다.
- 실제 Chrome headless `file://` 비교 검증 결과: v0.1.3은 `app-shell` 미렌더링, v0.1.4는 `app-shell`·`필요 소재 수` 렌더링 확인. v0.1.4 HTML에는 외부 `assets/` 참조가 없고 ZIP에는 HTML 하나만 포함된다.
- `npm run test:unit` 5개 PASS, `npm run test:sites` 4개 PASS, 인라인 모듈 JavaScript 구문 검사 PASS. v0.1.4 HTML·ZIP의 최종 해시와 GitHub Release 주소는 업로드 완료 뒤 이어서 기록한다.
- 검증 화면에서 1440px 폭의 `잔여 시간` 값이 줄바꿈되는 기존 UI 문제를 별도로 발견했다. 이번 오프라인 빈 화면 수정 범위에는 포함하지 않았으며, 다음 UI 보완 시 재현·수정한다.

## 2026-08-22 - v0.1.4 오프라인 패키지 공개 완료

- 공개 Release: `https://github.com/fullmetalsonic/sojae-remaining-calculator/releases/tag/v0.1.4`.
- 배포 파일: `sojae-remaining-calculator-v0.1.4.html` (217,545 bytes, SHA-256 `827855B32D441EB9031AEC526BD3740AA4549566EE9540BE0094A86AA37626F4`), `sojae-remaining-calculator-v0.1.4-offline.zip` (67,748 bytes, SHA-256 `0247259178FE2420F0A8EFA5CE8CE1FD82F70893BB5CBC32BC09B0D78C3D927B`).
- v0.1.4에는 오프라인 HTML·ZIP만 포함한다. Android Debug APK와 Windows EXE는 코드 변경이 없으므로 v0.1.3 Release를 유지하며, README와 v0.1.4 Release 설명에 이를 명시했다.
- GitHub Release에서 실제로 다시 내려받은 HTML·ZIP의 SHA-256이 배포 직전 해시와 일치했다. 내려받은 HTML을 Chrome `file://`로 실행해 `app-shell`과 `필요 소재 수` 렌더링을 확인했고, 내려받은 ZIP에도 동일 HTML 하나만 들어 있음을 확인했다.
- 기존 v0.1.3 Release 설명에는 오프라인 HTML·ZIP의 빈 화면 문제와 v0.1.4 수정본 링크를 경고로 추가했다. 기존 APK·EXE 다운로드는 유지했다.

## 2026-08-22 - v0.1.5 숫자 글꼴·ZIP 배포 정리

- 큰 숫자와 시간에 적용되던 `Cascadia Mono` 계열 글꼴 때문에 0 가운데에 점이 보였다. 숫자 전용 글꼴을 `Segoe UI`, `Noto Sans KR`, sans-serif 순서로 바꾸고 `tabular-nums`를 적용했다. 이제 0은 일반 형태로 보이면서 숫자 폭은 일정하게 유지된다.
- 단일 HTML 안에 CSS·JavaScript가 포함되므로 ZIP은 중복 배포물이다. ZIP 생성 PowerShell 스크립트를 제거했고, `npm run build:offline`은 단일 HTML만 만든다. README·오프라인 안내에서도 ZIP 다운로드·압축 해제 단계를 제거했다.
- v0.1.5로 웹·Android·Windows 버전을 정렬했다. Android는 versionCode 5/versionName 0.1.5, Windows 패키지는 0.1.5다.
- 검증: 웹 단위 테스트 5개 PASS, Sites 정적 배포 테스트 4개 PASS, 단일 HTML의 인라인 모듈 구문 PASS, Chrome `file://`에서 앱 화면 렌더링 PASS, Android 웹 자산 `index.html` 해시 일치, `:app:assembleDebug :app:lintDebug` BUILD SUCCESSFUL, Windows NSIS EXE 빌드 성공.
- 공개 저장소 명칭 후보 조사: billet·bloom·slab를 포괄하는 제품 분류는 `semi-finished steel`이며, 재가열로에 넣는 재료는 설비 문맥에서 `charge`로도 부른다. URL을 바꾸는 저장소 이름 변경은 사용자의 최종 후보 선택 뒤 별도로 수행한다.

## 2026-08-22 - v0.1.5 공개 배포·ZIP 제거 완료

- v0.1.5 Release: `https://github.com/fullmetalsonic/sojae-remaining-calculator/releases/tag/v0.1.5`. 포함 파일은 단일 HTML, Android Debug APK, Windows 설치 EXE뿐이며 ZIP은 포함하지 않는다.
- SHA-256: HTML `536C0F3AA0F18A3F2C78D2536DC74BC078CC25D394776056FED0200DDC065933`, APK `04F333AEEE7110F5298C20E566AC922215ACD86A7A2ED8A16E8DDCD6ECF79668`, EXE `A7B4ED42DDBD03A973C94EDFAAAFDBD92F0CCFCB960B59B8EC70656DB517A4CC`.
- 사용자의 명시 요청에 따라 v0.1.3·v0.1.4 Release에 있던 ZIP 자산만 삭제했다. 각 이전 릴리스의 설명도 남은 파일과 최신 v0.1.5 링크에 맞춰 정리했다.
- GitHub Release에서 새 HTML을 실제로 다시 내려받아 해시 일치와 Chrome `file://` 앱 화면 렌더링을 확인했다.
- README의 빠른 사용 안내도 최신 릴리스에서 HTML·APK·EXE를 함께 받도록 정정했다.

## 2026-08-22 - 공개 프로젝트 영문 검색성·저장소 이전 준비

- 사용자가 `semi-finished-steel-charge-calculator` 이름으로 GitHub 저장소·Pages 주소 이전을 승인했다. 이 명칭은 billet·bloom·slab의 공통 분류인 semi-finished steel과 재가열로 장입 재료를 뜻하는 charge를 함께 담는다.
- 첫 화면 README는 한국어·영어를 나란히 표기하고, 계산·디자인·오프라인·릴리스 문서는 각각 `.en.md` 영어판을 별도 추가했다. `docs/README.md`가 두 언어 문서를 한눈에 연결한다.
- 웹 페이지에는 한·영 설명, canonical URL, Open Graph, Twitter card, `WebApplication` JSON-LD, robots.txt, sitemap.xml을 추가했다. 새 주소는 `https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/`다.
- 웹 단위 테스트 5개와 Sites 정적 배포 테스트 4개가 PASS했으며, 프로덕션 빌드에 새 메타데이터·robots·sitemap 포함을 확인했다. Android 내장 `index.html`도 웹 빌드와 해시 일치한다.
- 실제 GitHub 저장소 이전, 새 Pages 배포, 기존 릴리스·링크 자동 이전 여부 확인은 다음 단계에서 기록한다.

## 2026-08-22 - GitHub 저장소·Pages 이전 완료

- 공개 저장소를 `fullmetalsonic/semi-finished-steel-charge-calculator`로 이전했고, 로컬 `origin`도 새 URL로 변경했다. GitHub 설명은 한·영 병기로 설정하고, steel, semi-finished-steel, billet, bloom, reheating-furnace, steel-mill, calculator, offline-first, android, electron 토픽을 추가했다.
- GitHub Pages 새 주소 `https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/`에서 수동 재배포 워크플로 `32545830437`이 성공했다. 새 페이지의 HTTP 200, canonical, JSON-LD, robots.txt, sitemap.xml을 확인했다.
- v0.1.5 Release와 HTML·APK·EXE 자산은 새 저장소 URL에서 유지되는 것을 확인했다. 기존 파일명은 현 릴리스 호환성을 위해 유지하며, 다음 기능 릴리스 때 새 프로젝트 명칭 파일명으로 전환한다.
- 영어 오프라인 안내는 특정 파일명 대신 단일 `.html` 다운로드를 안내하도록 조정했고, 영어 디자인 문서는 실제 한국어 동적 제목과 프로젝트 영어 이름을 구분해 설명한다.

## 2026-08-22 - v0.1.6 한·영 동작 화면 및 언어 선택

### 반영 내용

- `web/src/domain/i18n.js`에 한·영 문구와 시스템 언어 판별을 분리했다. 기본은 기기의 첫 번째 언어가 한국어면 한국어, 그 밖에는 영어이며, 화면 하단의 `언어 / Language` 선택에서 시스템 기본·한국어·English를 고정할 수 있다. 선택값은 로컬 저장소에만 보관한다.
- 화면 문구, 단위, 브라우저 탭 제목, Windows EXE 창 제목, 브라우저 알림 모달·시스템 알림을 선택 언어에 맞췄다. Android는 WebView가 전달한 선택 언어로 포그라운드 알림과 알림 채널 이름·설명을 표시한다.
- 한·영 언어 선택 기능은 `LanguageSelector.jsx`, 번역은 `i18n.js`, 시간·숫자 형식은 `format.js`로 분리했다. 기존 계산식과 목표 시각의 5분 단위 선택은 변경하지 않았다.
- README 첫 화면에 실제 단일 HTML을 Chrome으로 렌더링한 한국어·영어 PC 캡처를 추가했고, 디자인 기획서와 오프라인 안내에도 언어 동작을 기록했다.
- 새 기능 릴리스부터 단일 HTML·APK·EXE의 파일명을 `semi-finished-steel-charge-calculator`로 전환했다. Android/Windows 내부 앱 식별자는 기존 설치본 업데이트 호환성을 위해 유지했다.
- 440px 이하에서는 긴 한·영 문구가 겹치지 않도록 잔여 시간과 종료 예정 시간을 세로로 배치한다.

### 검증 결과

- 웹 단위 테스트: 계산·알림 5개와 언어 우선순위·시스템 언어 판별·번역 형식 3개, 총 8개 PASS.
- Sites 정적 배포 테스트: 4개 PASS. 웹 프로덕션 빌드 PASS.
- 단일 HTML: 외부 `assets/` 참조 없음, 인라인 모듈 스크립트 컴파일 PASS, Chrome `file://`에서 한국어·영어 PC 화면을 실제 렌더링하고 README 캡처로 반영했다.
- 모바일: Chrome headless 500px 폭에서 영어 모바일 레이아웃 렌더링을 확인했다. 390px 헤드리스 캡처는 Chrome의 최소 창 폭 처리 때문에 이미지가 잘렸으므로, 실제 Android 기기에서 한·영 390px급 화면을 추가 확인해야 한다.
- Android: v0.1.6(versionCode 6) `:app:assembleDebug :app:lintDebug` BUILD SUCCESSFUL. Android 내장 `index.html`과 웹 빌드 `index.html` SHA-256 일치.
- Windows: v0.1.6 `npm run dist:win` PASS. 패키지의 `resources/web/index.html`과 웹 빌드 `index.html` SHA-256 일치.

### 남은 검증

- 새 APK를 실제 Android 기기에 설치해 시스템 언어 자동 전환·하단 수동 전환·포그라운드 알림 언어를 확인해야 한다.
- 새 EXE를 실제 Windows에서 실행해 시스템 언어 자동 전환·수동 전환 뒤 창 제목과 최소화 경고 복원을 확인해야 한다.

### 공개 배포 완료

- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.6`.
- GitHub Pages: `https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/`. 커밋 `3ff29f5`의 Pages 배포 실행 `32546549412` 성공을 확인했고, 실제 배포 번들에 한국어·영어·`System default` 문구가 포함됨을 확인했다.
- 배포 파일: `semi-finished-steel-charge-calculator-v0.1.6.html`, `semi-finished-steel-charge-calculator-v0.1.6.apk`, `semi-finished-steel-charge-calculator-setup-v0.1.6.exe`.
- GitHub Release에서 다시 내려받아 확인한 SHA-256: HTML `685D4D2FD25C63830E2ED51BD376D9C40BE11931EDB128367C0C1DE86A9F1C2B`, APK `629BD5D6F43DAE4D4651B742821B5627A95E3BBFD040BD14B9EB54D060A9CF32`, EXE `D35676200498C1130936BF1DD60374E42B4746E12FF47325704A68E5F2039724`.

## 2026-08-22 - v0.1.7 휴대폰 알림 토글 연동

### 원인과 수정

- 기존 Android `MainActivity`가 앱을 열 때마다 `CalcForegroundService`를 시작했다. 이 서비스는 Android 규칙상 포그라운드 상태를 유지하기 위해 알림창에 계속 표시되므로, 화면의 `알림 꺼짐`은 경고 조건만 끄고 상태 알림은 남기는 불일치가 있었다.
- `CalcForegroundService.updateConfig`가 `alarmOn`을 직접 반영하도록 바꿨다. 켜면 포그라운드 서비스를 시작하고, 끄면 서비스를 중지한 뒤 같은 ID의 알림도 명시적으로 취소한다. 서비스 종료 시에도 알림을 다시 취소한다.
- 앱 시작 시 서비스·알림 권한을 자동 요청하지 않도록 `MainActivity`의 자동 시작을 제거했다. 사용자가 토글을 켜는 순간에만 Android 알림 권한을 요청하고 서비스를 시작한다.
- 문구형 `알림 켜짐/꺼짐` 버튼을 `휴대폰 알림` 레이블의 스위치로 바꿨다. 회색·왼쪽은 꺼짐, 초록·오른쪽은 켜짐이다. `ToggleSwitch.jsx`로 분리했고 키보드·스크린리더용 `role=switch`, `aria-checked`도 적용했다.

### 검증 결과

- 웹 단위 테스트 8개 PASS, Sites 테스트 4개 PASS, 웹 프로덕션 빌드 PASS.
- Chrome `file://` PC 렌더링에서 토글의 꺼짐 상태·설명 문구를 확인했다.
- Android v0.1.7(versionCode 7) `:app:assembleDebug :app:lintDebug` BUILD SUCCESSFUL. Android 내장 웹 `index.html`과 웹 빌드 해시 일치.
- Windows v0.1.7 `npm run dist:win` PASS. Windows 패키지의 내장 웹 `index.html`과 웹 빌드 해시 일치.

### 남은 검증

- 실제 Android 기기에서 이전 버전의 지속 알림이 새 APK 설치·앱 실행 뒤 토글 꺼짐으로 즉시 사라지는지, 켜면 다시 나타나는지 확인해야 한다. Android 시스템이 포그라운드 서비스 중지 직후 알림을 제거하는 실제 화면 검증은 이 환경에서 할 수 없다.

### 공개 배포 완료

- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.7`.
- GitHub Pages 배포 실행 `32547080889` 성공과 실제 배포 번들의 한국어·영어 `휴대폰 알림 / Phone alert` 토글 문구를 확인했다.
- GitHub Release에서 다시 내려받아 확인한 SHA-256: HTML `DBDAD6114801BD79AD035EF38166BD5AA76C9C0570F4A21E8D515E01C14C9302`, APK `09D9088F9DEFFC9FABB2181198ECEAC050392627670AE5536BF897C9D2645D61`, EXE `627D55017B7D1105B79E9373EB6A74A98AAB7584190DD836B75CB848EE2E614B`.

## 2026-08-22 - v0.1.8 플랫폼별 경고 방식 개선

### 반영 내용

- PC 단일 HTML은 브라우저 알림 권한이나 Windows 시스템 알림을 더 이상 요청하지 않는다. 기준 도달 시 탭 제목만 `🟥🟥 잔량 확인 필요 🟥🟥`와 `🟨🟨 잔량 확인 필요 🟨🟨`으로 0.8초마다 교체한다.
- 알림 토글 레이블을 `휴대폰 알림 / Phone alert`에서 `알림 설정 / Alert settings`로 변경했다. HTML에서 토글을 켜도 권한 대화상자가 나타나지 않는다.
- Android는 상태 표시용 포그라운드 알림과 별개로 고중요도 경고 채널(`sojae_calc_alert_v1`)을 사용한다. 경고 시 앱 화면의 모달(열려 있을 때)과 Android 시스템 팝업 알림 요청, 무음 30초 진동을 사용한다. 진동은 0.35초 작동·0.65초 휴지 패턴이며, Android 13 이상 알림 권한은 토글을 처음 켤 때 한 번만 요청한다.
- Windows EXE는 기존 메인 창 복원·포커스·작업표시줄 점멸에 더해, 항상 위에 표시되는 별도 확인 창을 연다. 메인 화면 또는 별도 창을 확인하면 작업표시줄 점멸을 해제한다.
- README 한국어·영어 PC 캡처를 새 `알림 설정 / Alert settings` 화면으로 다시 생성했고, 디자인·계산·오프라인 문서도 같은 동작을 설명하도록 갱신했다.

### 검증 결과

- 웹 단위 테스트 8개 PASS, Sites 정적 배포 테스트 4개 PASS, 웹 프로덕션 빌드 및 단일 HTML 생성 PASS.
- Chrome headless의 실제 단일 HTML에서 경고 제목 두 상태가 교체되는 것과 앱 화면 렌더링을 확인했다. 현재 소스·생성 번들·단일 HTML에는 `Notification.requestPermission` 및 브라우저 `Notification` 생성 코드가 없다.
- Android v0.1.8(versionCode 8) `:app:assembleDebug :app:lintDebug` BUILD SUCCESSFUL. Android 내장 웹 자산과 `web/dist/client`의 전체 파일 해시 일치 PASS.
- Windows v0.1.8 `npm run dist:win` PASS. `app.asar`에 `main.cjs`, `preload.cjs`, `alarm-window.cjs`, `alarm.html`이 포함됨을 확인했다.
- Git diff 공백 검사 PASS. 실제 Android 기기에서 알림 팝업·30초 진동, 실제 최소화된 Windows EXE에서 별도 창이 맨앞에 오는지의 실행 검증은 아직 남아 있다.

### 로컬 배포 산출물

- HTML `semi-finished-steel-charge-calculator-v0.1.8.html`: SHA-256 `038A00FA355D7277F6C2A97472FA39DBDCF1D217679F5BE72F5F90FE9D2FBD2D`.
- APK `semi-finished-steel-charge-calculator-v0.1.8.apk`: SHA-256 `800E1383F84C090AD16BEDBB802707BFD7E47F70106A0D9A902858CC176AEAA8`.
- EXE `semi-finished-steel-charge-calculator-setup-v0.1.8.exe`: SHA-256 `DEC2AB8ACD5DFEA4B609D16DE26B137F0CEFE6DC1C1C6FE009BE1125EC94118C`.

### 공개 배포 완료

- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.8`.
- GitHub Release에서 HTML·APK·EXE를 다시 내려받아 위의 로컬 SHA-256과 각각 일치함을 확인했다.
- GitHub Pages 배포 실행 `32548655704` 성공을 확인했고, 공개 페이지 HTTP 200과 실제 배포 JavaScript의 `Alert settings`, 빨강 경고 탭 제목 문자열, 브라우저 권한 요청 코드 부재를 확인했다.

## 2026-08-22 - 다음 UI 정돈 작업(로컬, 미배포)

### 반영 내용

- 기존 PC 3열·태블릿 2열·휴대폰 1열 구조는 유지했다. 세 섹션 제목을 모두 콘텐츠 시작선에 맞추고, 큰 색상 원형 번호를 작은 중성 번호로 바꿨다. 제목·밑줄 영역과 콘텐츠 시작 간격도 줄였다.
- 섹션별 주황·파랑·초록 제목 색을 제거했다. 일반 화면은 먹색·회색·흰색으로 정리하고, 파랑은 입력 강조·포커스, 짙은 초록은 필요 소재 수·추가 생산량, 빨강은 경고에만 남겼다.
- 잔여 시간과 종료 예정 시간을 같은 `HH:MM` 24시간 표기·글꼴·크기로 통일하고, 중복 보조 문구를 제거했다.
- 상단의 `모든 계산은 이 기기에서 처리` 문구를 삭제했다. 알림 설명도 `설정한 기준 이하가 되면 알려줍니다.`로 짧게 바꿨다.
- `docs/DESIGN_SPEC.md`와 영문판을 v0.3으로 올려 위계를 고정했고, README가 참조하는 한·영 대시보드 스크린샷도 새 화면으로 갱신했다.

### 검증 결과

- 웹 단위 테스트 8개 PASS, Sites 정적 배포 테스트 4개 PASS, Vite 프로덕션 빌드 PASS.
- 단일 HTML 미리보기(v0.1.9 로컬 산출물)에서 한·영 PC 화면을 실제 렌더링했다. 제목·구분선의 좌측 기준선, 동일한 `HH:MM` 시간 표기, 색상 역할을 스크린샷으로 확인했다.
- 알림 상태 시험에서 탭 제목 두 프레임이 교체되고, 단일 HTML에 브라우저 알림 권한 요청 코드가 없는 것을 다시 확인했다.

### 산출물 상태와 다음 단계

- Android 내장 웹 자산을 새 빌드와 동기화했고, `:app:assembleDebug :app:lintDebug`가 BUILD SUCCESSFUL로 끝났다. Android 내장 `index.html`과 웹 빌드의 SHA-256도 일치한다.
- Windows `npm run dist:win` 패키징이 성공했고, `win-unpacked/resources/web/index.html`과 웹 빌드의 SHA-256도 일치한다.
- 이 기록 시점에는 소스·문서·스크린샷·내장 자산과 `v0.1.9` 단일 HTML 미리보기만 로컬 상태다. GitHub Pages와 Release의 공개 HTML·APK·EXE는 아직 새 UI로 배포하지 않았다. 사용자가 승인하면 버전 번호를 정한 뒤 세 공개 산출물을 함께 갱신한다.

## 2026-08-22 - v0.1.9 UI 정돈 릴리스 준비

### 반영 내용

- 세 계산 영역의 제목·밑줄을 좌측 기준선에 맞추고, 큰 색상 번호 배지를 작은 중성 번호로 교체했다.
- 일반 화면은 먹색·회색·흰색으로 통일했다. 파랑은 수정 입력, 짙은 초록은 필요 소재 수와 추가 생산량, 빨강은 경고에만 사용한다.
- 잔여 시간과 종료 예정 시간을 동일한 `HH:MM` 표기·글꼴·크기로 통일하고, 중복 보조 문구와 `모든 계산은 이 기기에서 처리` 문구를 제거했다.
- `v0.1.9`: Android versionCode `9`, versionName `0.1.9`, Windows 패키지 `0.1.9`로 정렬했다.

### 검증 및 로컬 배포 산출물

- 웹 단위 테스트 8개 PASS, Sites 정적 배포 테스트 4개 PASS, 단일 HTML 생성 PASS.
- 한·영 PC, 900px 태블릿, 390px 휴대폰 폭을 실제 Chrome 렌더링으로 확인했다. 단일 HTML의 경고 탭 제목 두 프레임 교체 및 브라우저 알림 권한 요청 코드 부재도 확인했다.
- Android `:app:assembleDebug :app:lintDebug` BUILD SUCCESSFUL, Windows `npm run dist:win` PASS. 두 플랫폼에 포함된 `index.html`은 웹 빌드와 SHA-256 일치 PASS.
- HTML `semi-finished-steel-charge-calculator-v0.1.9.html`: SHA-256 `6B03CD44791EA761C265022CD7BAAA3055CD5B2E5C582392DA3B845B373CA737`.
- APK `semi-finished-steel-charge-calculator-v0.1.9.apk`: SHA-256 `3DED1DADB0B4CD3495CFF2B88C6BB91136EDE8AC0B3C39DC0D94584C2E737DA2`.
- EXE `semi-finished-steel-charge-calculator-setup-v0.1.9.exe`: SHA-256 `FE7D4996B6D0A8118C45896FAFDCAED46B4616AA14F258723CF1295F4205B498`.

### 공개 배포 및 메일 발송 완료

- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.9`. 단일 HTML·Android Debug APK·Windows 설치 EXE를 업로드했고, GitHub가 보고한 세 자산의 SHA-256 digest가 위의 로컬 SHA-256과 각각 일치한다.
- GitHub Pages 배포 실행 `32549871615`이 성공했다. 공개 주소 `https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/`에서 HTTP 200과 새 JavaScript 번들 참조를 확인했다.
- `fullmetalsonic@posco.com`으로 단일 HTML `semi-finished-steel-charge-calculator-v0.1.9.html`을 첨부해 Outlook 메일을 발송했다. 본문에는 README의 한·영 소개, 사용 방법, 기능, 배포 링크, v0.1.9 변경 사항을 포함했다.

## 2026-08-22 - v0.1.10 색상 위계 보정 릴리스 준비

### 반영 내용

- v0.1.9의 중성 화면을 유지하되, 순검정에 가까운 기본 글자색을 푸른 기가 약한 진회색으로 바꿨다.
- 기준 설정·잔량 및 종료 예정·목표 종료까지 장입할 소재에 각각 낮은 채도의 주황·파랑·초록 제목, 작은 번호, 옅은 밑줄을 적용했다.
- 잔여 시간은 파랑, 종료 예정 시간은 주황으로 구분했다. 잔량 입력의 파랑과 필요 소재 수·추가 생산량의 초록 강조는 유지했다.
- 디자인 기획서 한·영판을 v0.4로 갱신해 이 색상 역할을 이후 UI 추가 기능의 기준으로 기록했다.

### 검증 및 로컬 배포 산출물

- 웹 단위 테스트 8개 PASS, Sites 정적 배포 테스트 4개 PASS, 단일 HTML 생성 PASS.
- 한·영 PC 실제 Chrome 렌더링과 경고 탭 제목 프레임 교체를 확인했다. 단일 HTML에 브라우저 알림 권한 요청 코드는 없다.
- Android versionCode `10`/versionName `0.1.10`의 `:app:assembleDebug :app:lintDebug` BUILD SUCCESSFUL. Windows `0.1.10` 패키지 `npm run dist:win` PASS. 두 플랫폼의 내장 `index.html`은 웹 빌드와 SHA-256 일치 PASS.
- HTML `semi-finished-steel-charge-calculator-v0.1.10.html`: SHA-256 `64D27013B52E571ADD61B86C2FB97D8C1953C86CE61EF0BC9806E499DD270D56`.
- APK `semi-finished-steel-charge-calculator-v0.1.10.apk`: SHA-256 `A4C45B823CA64B59FE159E96093E3B41761029CB094A3582B83050E22AFC7502`.
- EXE `semi-finished-steel-charge-calculator-setup-v0.1.10.exe`: SHA-256 `655296D39D1015B182F293588F4E289E7F0AA243A8D55998EEE50F9F7F8574DE`.

### 공개 배포 완료

- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.10`. GitHub가 보고한 HTML·APK·EXE 세 자산의 SHA-256 digest가 위의 로컬 SHA-256과 각각 일치한다.
- GitHub Pages 배포 실행 `32551955722`이 성공했다. 공개 주소 `https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/`에서 HTTP 200과 v0.1.10 JavaScript·CSS 번들 참조를 확인했다.

## 2026-08-22 - v0.1.11 섹션 번호 가독성 보정 릴리스 준비

### 반영 내용

- 섹션 제목 앞의 `1·2·3`을 제목색의 18px 굵은 숫자로 키웠다. 원형 배지나 추가 장식은 넣지 않았으며, 제목보다 크지 않게 유지했다.
- 휴대폰에서는 16px로 맞춰 제목과 함께 즉시 읽히도록 했다.
- 디자인 기획서 한·영판에 번호의 크기·색·위계 기준을 추가했다.

### 검증 및 로컬 배포 산출물

- 웹 단위 테스트 8개 PASS, Sites 정적 배포 테스트 4개 PASS, 단일 HTML 생성 PASS.
- 한글 PC 실제 Chrome 렌더링에서 18px 제목 번호와 세 영역의 정렬을 확인했다. 경고 탭 제목 프레임 교체와 브라우저 알림 권한 요청 코드 부재도 다시 확인했다.
- Android versionCode `11`/versionName `0.1.11`의 `:app:assembleDebug :app:lintDebug` BUILD SUCCESSFUL. Windows `0.1.11` 패키지 `npm run dist:win` PASS. 두 플랫폼의 내장 `index.html`은 웹 빌드와 SHA-256 일치 PASS.
- HTML `semi-finished-steel-charge-calculator-v0.1.11.html`: SHA-256 `91F258874E14883740F54854882D63589F49028D7B7BD73C79A87393187BFAD7`.
- APK `semi-finished-steel-charge-calculator-v0.1.11.apk`: SHA-256 `269045C76EBA599B5DB60D7C514DD3FAD367D67A7C2C8E3A8950E45F3CA56515`.
- EXE `semi-finished-steel-charge-calculator-setup-v0.1.11.exe`: SHA-256 `8896053E2C3D67B8EA684BD82D28A92CD7B5DF170626C5202250FB2469E98914`.

## 2026-08-22 - 원본 대비 UI 감사 및 보조 결과 위계 보정 (로컬, 미배포)

### 감사 기준과 확인 결과

- 사용자 원본인 `소재잔량계산기-18.html`과 `잔량계산기 v5.apk` 내부 `assets/index.html`을 확인했다. 두 원본은 같은 카드형 정보 구조를 사용하며, 결과 수치가 같은 크기·같은 시각적 묶음으로 읽히는 점이 장점이다.
- 현재 가로 3열 구조는 PC 작업 흐름에 맞으므로 유지한다. 세로 카드형 원본으로 되돌리지는 않는다.
- 불일치 원인을 CSS로 확인했다. 기존에는 잔여 시간·종료 예정 시간은 최대 `42px`, 추가 생산량은 PC에서 최대 `50px`, 휴대폰 440px 이하에서는 전자는 `38px`·후자는 `30px`이어서 같은 보조 결과가 화면 폭마다 서로 다른 크기로 보였다.

### 반영 내용

- `--metric-secondary-size: clamp(30px, 3vw, 42px)` 토큰 하나로 잔여 시간·종료 예정 시간·추가 생산량의 숫자 크기를 통일했다.
- 필요 소재 수만 별도 1순위 크기로 유지했다. 색상은 각각 파랑·주황·초록 역할색만 사용한다.
- 한·영 디자인 기획서에 위 수치 위계 규칙을 기록했다.

### 검증 및 보류 상태

- 웹 단위 테스트 8개 PASS, Sites 정적 배포 테스트 4개 PASS, 단일 HTML 생성 PASS, `git diff --check` PASS.
- 단일 HTML을 실제 Chrome으로 1440px PC, 900px 태블릿, 390px 휴대폰 및 영어 390px에서 다시 캡처했다. 세 보조 결과가 각 폭에서 같은 CSS 수치 규칙으로 렌더링되고, 필요 소재 수만 더 크게 유지됨을 확인했다.
- 감사 증빙 캡처는 `docs/images/audit-v0.1.11/`에 보관한다.
- 이 보정은 아직 Android 자산·Windows EXE·GitHub Pages·GitHub Release에 동기화하거나 공개하지 않았다. 사용자 확인 뒤에만 v0.1.11 배포 산출물을 다시 만들고 공개한다.

## 2026-08-22 - UI 감사 재수행 및 공통 그리드 보정 (로컬, 미배포)

### 사용자 승인 범위

- PC 가로 3열은 유지한다. 동작·계산식은 바꾸지 않고, 상단 시간 기준 표기와 화면 위계·정렬만 다시 설계한다.

### 감사에서 확정한 문제와 반영 내용

- 기존 `1·2·3`은 CSS 크기가 같아도 한 자리 숫자의 폭 차이 때문에 시각적으로 불균일했다. 고정폭 두 자리 `01·02·03`과 전용 그리드 열로 바꿨다.
- 상단 시계에 `현재 시각 (로컬 기준)` / `Current time (local)`을 추가해 계산 기준 시간이 이 기기 시간임을 명시했다.
- 1번 기준 설정은 작은 두 입력을 한 줄로 묶었다. 2번 잔량과 3번 목표 종료 시각은 제목·입력 상단·입력 높이·결과 구분선을 같은 행에 맞췄다.
- 실제 렌더링 중 `.time-picker button`의 선택자 우선순위가 공통 높이 규칙을 덮어 목표 종료 시각 입력이 짧아지는 P1 오류를 발견했다. `.time-picker .time-picker__trigger`에 명시적 높이 규칙을 적용하고, 휴대폰에도 별도 높이를 적용했다.
- 잔여 시간·종료 예정 시간·추가 생산량은 계속 하나의 `--metric-secondary-size` 토큰을 사용하며, 필요 소재 수만 최상위 숫자로 남긴다.
- 디자인 기획서를 v0.5 한·영판으로 갱신했고, 독립 검토 기록은 프로젝트 루트 `design-qa.md`에 남겼다.

### 실제 검증 결과와 한계

- 웹 단위 테스트 8개 PASS, Sites 정적 배포 테스트 4개 PASS, 단일 HTML 생성 PASS, `git diff --check` PASS.
- 실제 Chrome 단일 HTML을 1440px PC, 900px 태블릿, 390px 한국어·영어 휴대폰 폭에서 캡처·검토했다. 증빙은 `docs/images/audit-v0.1.11/18-revision3-pc-ko.png`부터 `22-revision3-mobile-en.png`까지다.
- `design-qa.md`의 최종 결과는 `passed`다. 단, 수정 범위가 시각 레이아웃이어서 시간 선택창을 열고 고르는 수동 상호작용은 이번 시각 검토에서 재수행하지 않았다. 선택기 동작 코드는 변경하지 않았다.
- Android 내장 자산·Windows EXE·GitHub Pages·GitHub Release는 아직 이번 수정으로 다시 만들거나 공개하지 않았다.

## 2026-08-22 - 1번 설정 입력 흐름 및 빈 잔량 기본값 보정 (로컬, 미배포)

### 반영 내용

- 이전 보정에서 1번 기준 설정의 Pitch·추가 점검을 PC에서도 한 줄로 둔 것은 첫 번째 열의 좁은 폭과 독립 입력 흐름에 맞지 않는다는 사용자 피드백을 받았다. PC는 두 개의 작은 입력을 세로로 분리했고, 태블릿·휴대폰에서만 한 줄을 유지한다.
- 신규 실행의 `remainingQuantity` 기본값을 `""`로 바꿨다. 기본 설정은 `web/src/domain/defaultSettings.js` 모듈로 분리했으며, 기존 `localStorage` 값은 사용자가 이미 입력한 데이터이므로 지우지 않는다.
- 빈 잔량에서는 잔여 시간과 종료 예정 시간이 `—`로 표시되어, 추정값을 결과처럼 보이지 않게 한다. 목표 종료 시각 기반 필요 소재 수 계산은 잔량과 독립이므로 계속 표시된다.
- 캡처 도구에 `CAPTURE_REMAINING_QUANTITY` 변수를 추가해 빈 잔량 초기 상태를 재현 가능하게 했다.

### 검토 및 검증

- 웹 단위 테스트는 기본 빈 잔량을 포함해 9개 PASS, Sites 정적 배포 테스트 4개 PASS, 단일 HTML 생성 PASS, `git diff --check` PASS.
- PC 빈 잔량 상태는 `docs/images/audit-v0.1.11/23-empty-remaining-pc-ko.png`, PC 세로 설정은 `24-settings-vertical-pc-ko.png`, 태블릿·휴대폰 한·영 반응형은 `26`~`28` 캡처에서 확인했다.
- `design-qa.md`에 Iteration 3와 최종 통과 기준을 누적했다. Android·EXE·Pages·Release는 아직 동기화·배포하지 않았다.

## 2026-08-22 - v0.1.11 공개 배포 및 산출물 대조 완료

### 포함 기능

- 기존 기능을 제거하지 않았다. 목표 종료 시각 선택(5분 단위와 `06:25`·`18:25` 프리셋), 한·영/시스템 언어, 알림 기준 본수와 토글, Android 알림·진동, PC HTML 경고 탭 제목 교대, Windows 알림 전면 창이 모두 기존 구현 상태로 포함된다.
- 이번 UI 보정은 PC 3열 구조 유지, PC에서의 1번 설정 세로 입력, 신규 잔량 빈값, `(로컬 기준)` 시각 표기, `01·02·03` 제목 번호, 보조 결과 공통 크기다.

### 최종 검증

- 웹 단위 테스트 9개와 Sites 테스트 4개가 PASS했다. 단일 HTML을 실제 Chrome으로 실행해 앱 루트 렌더링, 경고 제목의 `🟨🟨`·`🟥🟥` 교대, 브라우저 알림 권한 요청 코드 부재를 확인했다.
- Android `:app:assembleDebug :app:lintDebug`와 Windows `npm run dist:win`이 PASS했다. 웹·Android 내장·Windows 내장 `index.html` SHA-256은 모두 `2206966B7C32F86CE05C29B5A75C08F69654FB66DFAF17E755B487D4078D292A`로 일치한다.
- 공개 파일 SHA-256: HTML `DDD8BF2282EE7BC8D63CF6852990DF08495DF06A644B3EA72F328C174EB2CFD2`, APK `37F260BCDCA12825CE454765D716660C50516FABBE63DD02C860B25CF4B07CB7`, EXE `BD844B53C70E9B24430EDD91E7C9A9ECBDE1AD4F7A767EC1CDD2A8D5106BBC1C`.

### 공개 상태

- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.11`. GitHub Release가 표시한 각 자산 digest는 위 로컬 SHA-256과 일치한다.
- GitHub Pages 실행 `32554361839`이 성공했다. `https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/`에서 HTTP 200, 앱 루트, v0.1.11 JavaScript·CSS 번들 참조를 확인했다.

## 2026-08-22 - v0.1.12 기존 자동 잔량값 마이그레이션 배포

### 원인과 보정

- v0.1.10 이하가 초기값 `120`을 즉시 `localStorage`에 저장했으므로, v0.1.11의 신규 빈 기본값보다 기존 저장값이 우선 적용됐다. 브라우저 창을 닫아도 `localStorage`는 유지되는 것이 원인이다.
- `web/src/domain/settingsMigration.js`에 저장소 버전 `1`의 일회성 마이그레이션을 분리했다. 이전 저장값이 정확히 `120`이고 저장소 버전이 없을 때만 빈값으로 바꾸며, 그 외 잔량과 이후 사용자가 다시 입력한 `120`은 유지한다.
- 일반 저장 훅은 선택적 마이그레이션 함수를 받도록만 확장했으며 계산·알림·언어 동작은 변경하지 않았다.

### 최종 검증 및 공개

- 웹 단위 테스트 12개와 Sites 테스트 4개가 PASS했다. 실제 단일 HTML에서 구형 저장값 `120`을 주입하고 재실행해 잔량 입력값이 빈칸으로 바뀌는 것을 확인했다. 같은 검증에서 앱 렌더링, 탭 경고 제목 교대, 브라우저 알림 권한 요청 코드 부재도 PASS했다.
- Android versionCode `12`/versionName `0.1.12`의 `:app:assembleDebug :app:lintDebug` 및 Windows `npm run dist:win`이 PASS했다. 웹·Android 내장·Windows 내장 `index.html` SHA-256은 모두 `DBF098398E772854E33C445F3FC70080A5E67656F200262A0BA9FC534354AF5A`로 일치한다.
- 공개 파일 SHA-256: HTML `C1BFCAB8C153DC38CF6F6B6D8A85604CE180CCD44E32A1E6F350E4CECA62E32E`, APK `6C1A8E00D747CE5347C6C5B173E74CA6D1E7FD6F5EA21C3ED2833D486DB442ED`, EXE `772B9C0F8172821AF41DA5DBF8060FDE670A9FCFD2B842102BAD918066DA3FF4`.
- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.12`. GitHub가 표시한 각 자산 digest는 위 로컬 SHA-256과 일치한다.
- GitHub Pages 실행 `32554934216`이 성공했고, 공개 주소에서 HTTP 200 및 v0.1.12 JavaScript 번들 참조를 확인했다.

## 2026-08-24 - Windows 바로가기 아이콘 및 회사메일 안내 자료 추가 (로컬, 미공개)

### 결정과 구현

- Android 앱 아이콘 원본 `android/app/src/main/res/drawable-nodpi/ic_launcher_bitmap.png`을 Windows ICO 형식으로 변환해 `assets/icons/steel-charge-calculator.ico`에 추가했다. ICO 헤더 `00 00 01 00`과 파일 크기 41,086 bytes를 확인했다.
- Windows 탐색기의 HTML 파일 아이콘은 기본 브라우저 연결 아이콘이므로 개별 HTML에 ICO를 적용할 수 없다. 바로가기의 `속성 → 아이콘 변경`에 ICO를 사용하는 방법을 `docs/USER_GUIDE.html`과 영문판 `docs/USER_GUIDE.en.html`에 기록했다.
- HTML 내부의 favicon은 브라우저 탭 아이콘용이며 탐색기 파일 아이콘을 바꾸지 않는다. 이 요청에서는 탐색기·바로가기 사용 목적에 맞는 ICO 제공만 반영했고, 새 웹·APK·EXE 릴리스는 만들지 않았다.
- README와 문서 색인에 아이콘 경로, 한글·영문 상세 안내서, 디버그·재발 방지 대장을 연결했다.

### 검증과 발송

- 한글·영문 상세 안내서를 실제 Chrome으로 열어 제목·표·최신 화면이 보이는지 확인했다. 문서 색인의 링크와 ICO 파일 형식도 확인했다.
- 구성된 회사 수신자에게 연결된 발신 계정으로 메일을 발송했다. 본문은 HTML 형식이며 최신 한국어 화면을 인라인으로 포함한다.
- 보낸편지함 재확인 결과: 수신자·제목·인라인 이미지 1개·일반 첨부 4개가 일치했다. 첨부는 v0.1.12 단일 HTML(226,641 bytes), 한글 안내서(7,151 bytes), 영문 안내서(6,696 bytes), ICO(41,086 bytes)다.

### 미공개 상태

- 이번 아이콘·문서 추가는 로컬 Git 기록에만 포함한다. 사용자의 별도 GitHub 게시 요청 전에는 Pages·Release를 갱신하지 않는다.

## 2026-08-24 - Windows 아이콘·안내서 GitHub 동기화

- 사용자의 명시 요청으로 커밋 `e99da92`를 공개 `main` 브랜치에 푸시했다. 업로드 전 이번 커밋 범위에서 회사 메일 주소와 Windows 절대 경로를 검사했고, 메일 주소 1건은 공개용 표현으로 정정한 뒤 재검사했다.
- 공개 저장소에는 ICO 아이콘, 한글·영문 상세 안내서, 디버그·재발 방지 대장과 문서 색인이 포함된다. 실행 HTML·APK·EXE와 GitHub Release는 v0.1.12를 그대로 유지했다.
- 자동 GitHub Pages 실행 `32682254297`이 성공했고, 공개 주소 HTTP 200을 확인했다.

## 2026-08-24 - v0.1.13 POSCO 관련 국가 언어 지원 및 공개 배포

### 조사·결정 범위

- 공개 자료 기준으로 대한민국(포항·광양), 인도네시아(PT Krakatau POSCO), 중국 ZPSS의 열간압연 관련 정보를 확인했다. 중국 ZPSS는 2026년 소유 구조 변경 공개 설명이 있어 현재 POSCO 운영으로 단정하지 않고, 중국어 지원의 공개 자료 근거로만 기록했다.
- 인도 POSCO·JSW 일관제철소 계획은 열간압연 공정을 포함하지만 목표 준공 시점이 2031년이므로 현재 운영 라인으로 분류하지 않았다. 사용자의 선제 대응 요청에 따라 힌디어와 기존 영어를 제공한다.
- 시스템 기본은 `ko`·`zh`·`id`·`hi`를 각각 한국어·중국어 간체·인도네시아어·힌디어로 선택하고, 나머지는 영어로 처리한다. 하단 드롭다운은 시스템 기본과 다섯 수동 언어를 제공한다.

### 구현

- 웹 번역 모듈·숫자/기간 표기·언어 선택 컴포넌트를 확장했다. 기존 계산식, 빈 잔량 기본값, 5분 시간 선택, 알림 토글과 기준값은 변경하지 않았다.
- Windows EXE 경고창 IPC에 언어를 전달해 제목·확인 버튼까지 선택 언어로 표시한다.
- Android 상태 알림과 팝업 알림의 문구·채널명을 `LocalizedText.java`로 분리해 한국어·영어·중국어 간체·인도네시아어·힌디어를 지원한다.
- `docs/LANGUAGE_SUPPORT.md`에 공개 자료 범위, 중국 소유 구조 관련 주의, 인도 선제 지원의 한계와 확인 절차를 한·영 병기로 기록했다. 한·영 사용 안내서와 디자인 기획서를 v0.1.13/v0.6으로 갱신했다.

### 검증·공개

- 웹 단위 테스트 13개와 Sites 테스트 4개가 PASS했다. 단일 HTML 실제 Chrome 검증에서 구형 `120` 저장값 마이그레이션, 여섯 언어 선택값, 중국어·인도네시아어·힌디어 렌더링, 경고 탭 제목 교대, 브라우저 알림 권한 요청 코드 부재를 확인했다.
- 1440px PC와 390px 휴대폰 폭에서 중국어·인도네시아어·힌디어를 캡처·육안 검토했다. 인도네시아어의 초기 가로 넘침은 수정했고, 캡처 도구에 가로 넘침 자동 검사를 추가했다.
- Android `:app:assembleDebug :app:lintDebug`, Windows `npm run dist:win`, 내장 웹 `index.html` 3곳 해시 대조가 PASS했다. 웹·Android 자산·Windows 자산 `index.html` SHA-256은 모두 `9CB1387AACF824B80AC847E468CF1304FAD622E1A3655CCB6BDCA8D42424B045`다.
- v0.1.13 공개 Release의 HTML·APK·EXE는 GitHub 표시 digest와 실제 재다운로드 SHA-256이 로컬 파일과 각각 일치한다. HTML `18B11075DE0AB81084BD904253EC278EE87406CA70BD20AF98976AD8DD2A78EE`, APK `1464860B650B31FDF84F1B691E679B7E5F588F768ECE77EEA1181F02F86173B3`, EXE `F3F770DD99B725E9F0CCD639BE6807A3D2AD07A2C90485F9DBCFB4B0B0570933`.
- Release: `https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.13`. GitHub Pages 실행 `32691868129`이 성공했고 공개 주소 HTTP 200 및 v0.1.13 번들 참조를 확인했다.

### 회사 메일

- 연결된 Gmail 발신 계정에서 구성된 회사 수신자에게 v0.1.13 배포 메일을 보냈다. 최신 한국어 화면을 본문에 인라인으로 넣고, 단일 실행 HTML(234,262 bytes), 한글 상세 안내서(8,018 bytes), 영문 상세 안내서(7,447 bytes)를 첨부했다.
- 보낸편지함 재확인에서 수신자·제목·일반 첨부 3개·인라인 이미지 1개·파일명·크기가 모두 일치했다.

### 남은 현장 검증

- Android 실제 기기에서 중국어·인도네시아어·힌디어 상태/팝업 알림 채널 표시와 권한·진동 동작은 이번 환경에서 N/A다. 코드 컴파일·Lint와 웹 렌더링까지만 검증했으며, 현장 기기에서 최종 확인이 필요하다.
