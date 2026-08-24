package com.sojaecalc;

import java.util.Locale;

final class LocalizedText {
    private LocalizedText() { }

    static String language(String candidate) {
        String normalized = candidate == null ? "" : candidate.toLowerCase(Locale.ROOT);
        if (normalized.startsWith("ko")) return "ko";
        if (normalized.startsWith("zh")) return "zh";
        if (normalized.startsWith("id")) return "id";
        if (normalized.startsWith("hi")) return "hi";
        return "en";
    }

    static String waitingTitle(String language) {
        switch (language(language)) {
            case "ko": return "계산 대기 중";
            case "zh": return "等待计算";
            case "id": return "Menunggu perhitungan";
            case "hi": return "गणना की प्रतीक्षा";
            default: return "Waiting for calculation";
        }
    }

    static String waitingBody(String language) {
        switch (language(language)) {
            case "ko": return "앱에서 목표 종료 시각을 설정하세요.";
            case "zh": return "请在应用中设置目标结束时间。";
            case "id": return "Atur waktu selesai target di aplikasi.";
            case "hi": return "ऐप में लक्ष्य समाप्ति समय सेट करें।";
            default: return "Set the target finish time in the app.";
        }
    }

    static String requiredTitle(String language, int required) {
        switch (language(language)) {
            case "ko": return "필요 소재 수 : " + required + "본";
            case "zh": return "所需坯料数：" + required + "根";
            case "id": return "Material yang diperlukan: " + required + " batang";
            case "hi": return "आवश्यक चार्ज: " + required;
            default: return "Required charges: " + required;
        }
    }

    static String requiredBody(String language) {
        switch (language(language)) {
            case "ko": return "목표 종료 시각까지 장입할 소재 수";
            case "zh": return "到目标结束时间的装炉坯料数";
            case "id": return "Material yang diisi hingga waktu selesai target";
            case "hi": return "लक्ष्य समाप्ति समय तक चार्ज";
            default: return "Charges to load until the target finish time";
        }
    }

    static String alertTitle(String language) {
        switch (language(language)) {
            case "ko": return "잔량 최종 확인 필요";
            case "zh": return "需要最终确认坯料余量";
            case "id": return "Pemeriksaan material akhir diperlukan";
            case "hi": return "अंतिम सामग्री जाँच आवश्यक";
            default: return "Final material check required";
        }
    }

    static String alertBody(String language, int required) {
        switch (language(language)) {
            case "ko": return "목표 종료까지 약 " + required + "본 남았습니다.";
            case "zh": return "到目标结束时间约需 " + required + " 根坯料。";
            case "id": return "Sekitar " + required + " batang diperlukan hingga waktu selesai target.";
            case "hi": return "लक्ष्य समाप्ति तक लगभग " + required + " चार्ज शेष हैं।";
            default: return "About " + required + " charges remain until the target finish time.";
        }
    }

    static String statusChannelName(String language) {
        switch (language(language)) {
            case "ko": return "소재 잔량 계산기";
            case "zh": return "坯料余量计算器";
            case "id": return "Kalkulator Sisa Material";
            case "hi": return "स्टील चार्ज शेष कैलकुलेटर";
            default: return "Steel Charge Calculator";
        }
    }

    static String statusChannelDescription(String language) {
        switch (language(language)) {
            case "ko": return "필요 소재 수 실시간 표시 및 잔량 확인 알림";
            case "zh": return "实时显示所需坯料数及余量确认提醒";
            case "id": return "Tampilan material yang diperlukan secara langsung dan peringatan pemeriksaan";
            case "hi": return "आवश्यक चार्ज का लाइव प्रदर्शन और सामग्री जाँच चेतावनी";
            default: return "Live required-charge display and material check alerts";
        }
    }

    static String alertChannelName(String language) {
        switch (language(language)) {
            case "ko": return "소재 잔량 확인 알림";
            case "zh": return "坯料余量确认提醒";
            case "id": return "Peringatan pemeriksaan material";
            case "hi": return "सामग्री जाँच चेतावनी";
            default: return "Material check alert";
        }
    }

    static String alertChannelDescription(String language) {
        switch (language(language)) {
            case "ko": return "설정한 소재 본수 기준에 도달하면 표시되는 팝업 알림입니다.";
            case "zh": return "达到设定坯料数量阈值时显示的弹出提醒。";
            case "id": return "Peringatan pop-up saat ambang material yang diatur tercapai.";
            case "hi": return "निर्धारित सामग्री सीमा पहुँचने पर प्रदर्शित पॉप-अप चेतावनी।";
            default: return "Popup alert when the configured material threshold is reached.";
        }
    }
}
