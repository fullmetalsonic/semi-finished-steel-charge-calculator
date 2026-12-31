# 소재 잔량 계산기 / Semi-Finished Steel Charge Calculator

제철소 재가열로 작업에서 목표 종료 시각까지 장입할 소재 수와 예상 생산량을 계산하는 오프라인 우선 도구입니다. 빌렛(billet)과 브룸(bloom)처럼 가열로에 장입하는 반제품 철강 소재를 대상으로 합니다.

An offline-first calculator for steel-mill reheating operations. It calculates the number of semi-finished steel charges and the estimated production required until a selected finish time. It is intended for reheating-furnace material such as billets and blooms.

## 빠른 사용 / Quick start

- **PC 장입 장표 / PC LOT schedule · v0.2.11-pc** · [PC 웹 / Open PC site](https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/pc/) · [PC용 단일 HTML / Offline HTML](https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/download/v0.2.11-pc/semi-finished-steel-charge-calculator-v0.2.11-pc.html)
- **결함등급**은 재질과 추출온도 사이에 표시합니다. 엑셀의 결함등급 열을 읽거나 수동 생성 시 1~4를 선택하세요. 등급은 계산에 영향을 주지 않습니다.
- **Defect grade** appears between steel grade and extraction temperature. Paste a 결함등급 column or select 1–4 when adding a LOT. This field is for display only.
- **장입 중지**에서 마지막 LOT와 해당 행의 몇 본까지 장입할지 지정하세요. 현재 장입 위치(추정)까지는 즉시 중지로 반영하고, 그 뒤는 예약합니다. **중지 예약 중**을 누르면 변경하거나 취소할 수 있습니다. 도달 알림은 계산기 안에서만 표시되며 실제 설비는 제어하지 않습니다.
- **Stop charging** lets you choose the final LOT and piece number within that row. The calculator applies a stop at or before the estimated charging position immediately. For a later position, it schedules a stop that you can edit or cancel. The app alerts you when the estimate reaches that point. It does not control equipment.
- **생산기한일**은 엑셀에서 같은 이름의 열을 읽거나 LOT 수동 생성 시 입력합니다. PC 날짜 기준으로 8~15일 전은 노랑, 1~7일 전은 주황, 당일은 빨강(D-Day), 초과는 진한 빨강(D+일수)으로 표시합니다. 기한은 장입 순서와 계산 결과에 영향을 주지 않습니다.
- **Production deadline** comes from the optional 생산기한일 column or manual LOT entry. The PC's local date determines the countdown. Yellow means 8–15 days left, orange 1–7 days, red due today, and dark red overdue. Deadlines do not affect the sequence or calculations.
- 자동차감 연동 중에는 최초 잔량 입력부터 각 LOT의 마지막 본 이후 20본 이상 추출된 행만 표와 선택 목록에서 숨깁니다. 잔량 보정 시 다시 계산하며 연동을 끄면 모두 표시합니다. **이전 LOT 복원**으로 한 행씩 되살리고 실제 잔량을 입력하세요. 주문치수가 바뀐 첫 행은 연보라색으로, 재질이 바뀐 첫 행은 굵게, 추출온도는 상승(빨강 ↑)과 하락(파랑 ↓)으로 표시합니다.
- From the first confirmed count, linked mode hides a row in both lists once 20 more pieces have been extracted after its last piece. Corrections recalculate visibility. Turning the link off shows all rows. Use **이전 LOT 복원** to restore the latest one and enter its actual remaining count. Lavender marks a new order size. Bold marks a new grade. Red ↑ and blue ↓ show temperature changes.
- **예정 LOT 삭제** · 작업지시가 취소되면 장표 보기에서 미장입 LOT를 체크하고 **삭제**를 누르세요. 예약한 LOT를 삭제하면 확인 후 예약도 취소됩니다. 실행 취소 시 LOT만 복원합니다.
- **Cancel a planned LOT** · Select uncharged rows in 장표 보기 and click 삭제. Deleting the reserved LOT also cancels its stop after confirmation. Undo restores the rows only.
- 연노랑은 최대 56본 기준 로내 추정 구간입니다. 장입된 LOT는 이동·삭제가 제한됩니다. 일부 장입된 LOT는 이미 장입된 본수를 앞에 남겨 분할할 수 있습니다.
- Pale yellow marks the estimated furnace contents (up to 56 pieces). Charged rows cannot be moved or deleted. When splitting a partially charged LOT, keep the charged pieces in the first row.
- 장표 보기의 **마지막 추출 시각**은 해당 행에서 추출할 마지막 소재의 예상 시각입니다. 50본 중 19본을 추출할 계획이면 19번째 본의 시각을 표시합니다.
- **Last extraction time** shows when the last planned piece in each row is expected to leave the furnace. If 19 of 50 pieces are scheduled, the time refers to piece 19.
- **자동차감 연동은 기본 ON**입니다. 현재 장입순서와 실제 잔량을 입력하면 그때부터 계산기가 완료한 것으로 추정한 본수만 차감합니다. OFF 동안의 생산은 다시 켜도 소급하지 않습니다. 순번이 빠지거나 장표가 끝나면 기준점을 다시 지정하세요.
- 마지막 위치는 해당 순번의 G열 전체 본수 기준입니다. 예를 들어 전체 40본 중 25본이 남았고 19본이 필요하면 34본까지입니다.
- **Linked countdown defaults to ON.** Select the current row and enter its remaining count to start. Only modeled completions count. Turning it back on skips the OFF interval. Reset the position after a gap or the end of the sheet. The endpoint counts from the start of the row in column G.
- 장표는 새로고침하거나 창을 닫으면 지워집니다. 결과는 계획 검토용입니다. / The schedule clears on reload or close. Results are for planning only.

### 기존 계산기 / Standard calculator · v0.1.18

- 웹 / Web: [계산기 열기 / Open calculator](https://fullmetalsonic.github.io/semi-finished-steel-charge-calculator/)
- 다운로드 / Downloads: [기존 계산기 / Standard release v0.1.18](https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/tag/v0.1.18)에서 단일 HTML, Android APK, Windows EXE를 선택합니다.
- HTML: 파일 하나를 내려받아 Chrome 또는 Edge에서 더블클릭해 사용합니다. 인터넷 연결은 계산에 필요하지 않습니다. 자세한 내용: [한국어 안내](docs/OFFLINE_GUIDE.md) · [English guide](docs/OFFLINE_GUIDE.en.md)
- PC 바로가기 아이콘: [Windows용 ICO 파일](assets/icons/steel-charge-calculator.ico)을 내려받아 HTML 실행 바로가기에 적용할 수 있습니다. HTML 파일 자체의 탐색기 아이콘은 브라우저 연결 아이콘으로 유지됩니다.

## v0.1.18 · 생산 계획 / Production plan

PC와 가로 태블릿에서는 3차까지의 공간을 미리 확보합니다. 피치를 추가하거나 삭제해도 기존 입력칸과 결과 위치가 유지됩니다. 세로 휴대폰에서는 사용하는 차수만큼 펼쳐집니다.

Desktop and landscape tablet layouts reserve space for three runs so controls and results stay in place. Portrait phones expand as runs are added.

피치는 각 차수에서 88초로 시작합니다. 피치와 잔량을 직접 입력하거나 ▲▼를 눌러 1초·1본씩 조절하세요. 길게 누르면 연속으로 바뀝니다.

Each run starts at 88 seconds. Type a pitch or quantity, or use ▲▼ to change it by one second or one charge. Hold to repeat.

자동 차감은 기본으로 켜집니다. 각 차수의 생산 → 추가 점검 → 사이즈 교체 순서로 기기 시각에 따라 차감합니다. 실제 설비와 연결되지 않으므로 생산이 중단되면 자동 차감을 끄고 잔량을 확인하세요. 다시 켜면 남은 초부터 이어집니다. 2·3차 잔량을 비우면 첫 빈칸 직전 차수까지의 피치와 시간으로 필요 본수를 예상합니다. 빈칸 이후는 제외하며 0본은 입력한 값으로 처리합니다. 1차 잔량도 비어 있으면 1차 피치로 계산합니다.

Auto deduction starts on. Each run proceeds through production, inspection and changeover using the device clock. The calculator has no equipment connection. Pause deduction during stoppages and check actual quantities. Resuming preserves partial seconds. A blank quantity in run 2 or 3 uses the preceding runs for the estimate. Runs from the first blank onward are excluded. Zero is an explicit quantity. If the first quantity is blank, the first pitch still gives an estimate.

자동 차감을 끄면 진행 중인 차수의 시작 시각이 현재 시각을 따라갑니다. 잔량과 잔여시간은 그대로이고 종료 예정 시각은 그만큼 늦어집니다. 다시 켜면 그 시각으로 시작을 고정하고 남은 초부터 차감합니다. 진행 중인 잔량을 직접 수정하면 수정 시각부터 새 본수로 계산합니다. 완료된 차수의 시각은 유지됩니다.

With auto deduction off, the current run starts at the current time. Its quantity and remaining duration stay fixed while the projected finish moves forward. Resuming fixes the start at the resume time and preserves partial progress. Correcting the active quantity restarts the calculation at the edit time. Completed runs keep their timestamps.

| 16:25 → 18:25 | 필요 / Required | 결과 / Result |
|---|---:|---|
| [1차 / One run](docs/images/example-1.png) | 80 | 일치 / On target |
| [2차 / Two runs](docs/images/example-2.png) | 90 | 5본 초과 / 5 excess |
| [3차 / Three runs](docs/images/dashboard-ko.png) | 68 | 2본 초과 / 2 excess |

부족·초과 모두 0~4본은 초록, 5~9본은 주황, 10본부터 빨강입니다. / Both shortages and excesses use green for 0–4, orange for 5–9 and red for 10 or more.

설치형 앱은 시작할 때 GitHub 최신 정식 버전을 확인합니다. 상단 버전 버튼에서 다시 확인할 수 있으며 설치는 직접 선택합니다. / Installed apps check GitHub for stable releases at startup. Use the version button to check again. Installation is manual.

## 주요 기능 / Key features

- 5분 단위 목표 종료 시각 및 `06:25`·`18:25` 빠른 선택 / 5-minute finish-time selection with `06:25` and `18:25` presets
- 필요 장입 본수와 추가 생산량 자동 계산 / Automatic charge-count and production calculation
- 설정 가능한 잔량 경고 / Configurable low-remaining-material alert
- 환경별 경고: HTML 탭 점멸, Android 팝업·30초 진동, Windows 전면 경고창 / Environment-specific alerts: HTML tab attention, Android popup/vibration, Windows foreground alert window
- 반응형 웹, Android APK, Windows EXE / Responsive web app, Android APK, and Windows EXE
- 단일 HTML 오프라인 실행 / Standalone offline HTML execution
- 시스템 자동·수동 언어 선택: 한국어, English, 简体中文, Bahasa Indonesia, हिन्दी / System-auto and manual language selection: Korean, English, Simplified Chinese, Indonesian, and Hindi

## 언어와 화면 / Language and screenshots

기본값은 기기의 시스템 언어를 따른다. `ko`·`zh`·`id`·`hi`는 각각 한국어·중국어 간체·인도네시아어·힌디어를 자동 선택하며, 그 밖의 언어는 English를 사용한다. 하단의 **언어 / Language** 선택에서 시스템 기본·한국어·English·简体中文·Bahasa Indonesia·हिन्दी로 고정할 수 있으며, 선택값은 이 기기에만 저장된다. 브라우저 탭·Windows EXE 창·경고창·Android 알림도 선택한 언어를 따른다. [조사 범위와 언어 지원](docs/LANGUAGE_SUPPORT.md)을 확인하세요.

By default, the app follows the device's system language. `ko`, `zh`, `id`, and `hi` automatically select Korean, Simplified Chinese, Indonesian, and Hindi respectively; other languages use English. Use the **언어 / Language** selector in the footer to lock System default, Korean, English, Simplified Chinese, Indonesian, or Hindi. The choice is stored only on that device. Browser tabs, Windows EXE and alert-window titles, and Android notifications use the selected language too. See [research scope and language support](docs/LANGUAGE_SUPPORT.md).

## 알림 동작 / Alert behavior

- **단일 HTML / Standalone HTML:** PC에서는 브라우저 알림 권한이나 Windows 시스템 알림을 요청하지 않습니다. 기준 도달 시 탭 제목이 `🟥🟥 잔량 확인 필요 🟥🟥`와 `🟨🟨 잔량 확인 필요 🟨🟨` 사이에서 바뀌어 탭의 주의를 끕니다. / On PC, it requests neither browser-notification permission nor a Windows system notification. The tab title alternates between the red and yellow material-check messages.
- **Android APK:** 앱이 열려 있으면 앱 내 경고를 표시합니다. 백그라운드에서는 Android 알림 권한과 기기 설정이 허용하는 범위에서 팝업 알림을 표시하고, 소리 없이 30초간 진동합니다. Android 13 이상에서는 토글을 처음 켤 때만 시스템 알림 권한을 요청합니다. / When the app is open, it shows the in-app alert. In the background, a heads-up notification is requested when Android permission and device settings allow it, plus a silent 30-second vibration. Android 13+ asks for notification permission only the first time alerts are enabled.
- **Windows EXE:** 기준 도달 시 최소화된 메인 창을 복원하고, 맨앞의 별도 경고창을 표시합니다. / On threshold reach, it restores the main window and shows a separate foreground alert window.

### 한국어 화면 / Korean UI

![Korean Steel Charge Calculator screen](docs/images/dashboard-ko.png)

### English screen / 영어 UI

![English Steel Charge Calculator screen](docs/images/dashboard-en.png)

## 문서 / Documentation

| 한국어 | English |
| --- | --- |
| [계산 명세](docs/CALCULATION_SPEC.md) | [Calculation specification](docs/CALCULATION_SPEC.en.md) |
| [디자인 기획서](docs/DESIGN_SPEC.md) | [Design specification](docs/DESIGN_SPEC.en.md) |
| [오프라인 HTML 안내](docs/OFFLINE_GUIDE.md) | [Offline HTML guide](docs/OFFLINE_GUIDE.en.md) |
| [상세 사용 안내](docs/USER_GUIDE.html) | [Detailed user guide](docs/USER_GUIDE.en.html) |
| [언어 지원 및 조사 범위](docs/LANGUAGE_SUPPORT.md) | [Language support and research scope](docs/LANGUAGE_SUPPORT.md) |
| [디버그·재발 방지 대장](docs/DEBUG_LOG.md) | Debug and recurrence-prevention log |
| [릴리스 점검표](docs/RELEASE_CHECKLIST.md) | [Release checklist](docs/RELEASE_CHECKLIST.en.md) |

## 개발 / Development

```powershell
cd web
npm install
npm run dev
```

`web/` is the responsive React source, `android/` packages the same web build in a WebView, and `desktop/` packages it as a Windows Electron app.

## 용어 / Terminology

`Semi-finished steel` covers steel products such as billets, blooms, and slabs. In the reheating-furnace context, a material loaded into the furnace is a `charge`. The project uses **Semi-Finished Steel Charge Calculator** as its English name.

## 공개 사용과 주의 / Open use and notice

This project is released under the [MIT License](LICENSE). It supports calculation only; final charging and operating decisions must follow the site procedure and the responsible operator's confirmation.

이 도구는 계산을 보조합니다. 실제 장입·설비 운전의 최종 판단은 현장 절차와 담당자의 확인이 우선합니다.
