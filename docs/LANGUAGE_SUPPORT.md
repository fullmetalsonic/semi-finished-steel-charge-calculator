# 언어 지원 및 조사 범위 / Language support and research scope

## 지원 언어 / Supported languages

화면 하단의 언어 선택은 `시스템 기본`, `한국어`, `English`, `简体中文`, `Bahasa Indonesia`, `हिन्दी`를 제공한다. 선택값은 이 기기의 로컬 저장소에만 보관된다.

The footer selector provides `System default`, `한국어`, `English`, `简体中文`, `Bahasa Indonesia`, and `हिन्दी`. The choice is stored only in local storage on that device.

시스템 기본에서는 첫 번째 기기 언어가 `ko`·`zh`·`id`·`hi`이면 각각 한국어·중국어 간체·인도네시아어·힌디어를 자동으로 선택한다. 그 밖의 언어는 영어를 사용한다. 수동 선택은 시스템 언어보다 우선한다.

With System default, the first device language automatically selects Korean for `ko`, Simplified Chinese for `zh`, Indonesian for `id`, and Hindi for `hi`. Other system languages use English. A manual selection takes priority over the system language.

화면 문구뿐 아니라 브라우저 탭 제목, Windows EXE 창·경고창, Android 상태 알림·팝업 알림도 같은 선택 언어를 사용한다. 계산식, 24시간제, 5분 단위 시간 선택은 언어와 무관하게 동일하다.

The screen, browser-tab title, Windows EXE title and alert window, and Android status and popup notifications use the same selected language. The formula, 24-hour clock, and five-minute time picker remain unchanged.

## 공개 자료 조사 기준 / Public-source research basis

이 언어 범위는 2026-08-24에 공개 자료로 확인한 POSCO 열간압연 관련 운영·사업 국가와 사용자의 선제 대응 요청을 바탕으로 정했다. 이것은 언어 지원 범위이며, 개별 제철소의 현재 가동 상태나 현장 표준을 보증하지 않는다.

This language scope uses public information reviewed on 2026-08-24 about POSCO-related hot-rolling operations and projects, plus the requested proactive coverage. It defines language support only; it does not certify a mill's current operating status or any site standard.

| 국가 / Country | UI 언어 / UI language | 범위와 공개 근거 / Scope and public basis |
| --- | --- | --- |
| 대한민국 / Republic of Korea | 한국어 | POSCO 공개 자료에서 포항 제2열연공장과 광양 열연 부서를 확인했다. [포항](https://newsroom.posco.com/en/poscos-pohang-works-fully-restored-all-factories-start-operation-from-the-20th/) · [광양](https://newsroom.posco.com/en/ask-expert-master-automation/) |
| 인도네시아 / Indonesia | Bahasa Indonesia | POSCO 공개 자료에서 PT Krakatau POSCO의 열연과 후판 공정을 확인했다. [PT Krakatau POSCO](https://newsroom.posco.com/en/pt-krakatau-posco-successfully-issues-700-million-global-bonds/) |
| 중국 / China | 简体中文 | ZPSS 공개 자료는 제강·열연·냉연 일관 공정을 설명한다. 다만 해당 회사의 2026년 소유 구조 변경 설명이 있어, 이 앱에서는 중국어 지원의 공개 자료 근거로만 사용하며 현재 POSCO 운영으로 단정하지 않는다. [ZPSS 공개 소개](https://www.zpss.com/PZSSSummary/index.aspx) |
| 인도 / India | हिन्दी + English | POSCO와 JSW의 인도 일관제철소 계획에는 열연 공정이 포함되며, 공개 목표 준공 시점은 2031년이다. 아직 운영 라인으로 분류하지 않고 사용자 요청에 따라 힌디어를 선제 지원한다. 영어도 계속 제공한다. [POSCO·JSW 발표](https://newsroom.posco.com/en/beyond-barriers-to-partners-posco-and-jsw-steel-shape-the-future-of-indian-steel/) |

힌디어는 인도에서 널리 쓰이는 연방 공용 언어 중 하나이며, 인도 전역의 유일한 언어를 뜻하지 않는다. 따라서 영어 선택을 함께 유지한다.

Hindi is one of India's widely used Union official languages; it is not a single language for all of India. English therefore remains available alongside Hindi.

## 확인 방법 / Verification

1. 하단 드롭다운에서 각 언어를 선택한다.
2. 제목, 섹션명, 단위, 알림 설정 문구가 즉시 바뀌는지 확인한다.
3. `시스템 기본`으로 되돌린 뒤 해당 기기 언어와 선택 결과가 맞는지 확인한다.
4. Android 또는 Windows EXE에서는 알림을 켠 뒤 경고 기준에 도달할 때 같은 언어의 경고 문구가 보이는지 현장에서 확인한다.

1. Select each language in the footer drop-down.
2. Confirm that the title, section labels, units, and alert text change immediately.
3. Return to System default and confirm that the result matches the device language.
4. For Android or Windows EXE, enable alerts and verify the same-language warning at the configured threshold in the target environment.
