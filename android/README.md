# Android APK

`web/`의 빌드 결과를 WebView 자산으로 포함하는 Android 앱이다. 자산은
`https://appassets.androidplatform.net/assets/`로 제공하므로, `file://` WebView
경로 제약 없이 JavaScript·CSS 번들을 안전하게 불러온다.

## 빌드 순서

1. 프로젝트 루트에서 `node scripts/build-web.mjs`를 실행한다.
2. 프로젝트 루트에서 `node scripts/sync-android-assets.mjs`를 실행한다.
3. `android`에서 `./gradlew assembleDebug`를 실행한다.

Gradle Wrapper(8.9)가 포함되어 있다. 공개 릴리스용 서명키는 저장소에 넣지 않는다.

## 실행 장애 확인

- WebView JavaScript 오류는 Android Logcat에서 `SojaeCalc` 태그로 확인한다.
- 화면 자산을 읽지 못하거나 WebView 렌더러가 종료되면 흰 화면 대신 안내 문구를 표시한다.
- 런처·알림 아이콘은 프로젝트 리소스 `ic_launcher`·`ic_stat_sojae`를 사용한다.
