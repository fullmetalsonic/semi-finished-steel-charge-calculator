function localeFor(language) {
  return {
    ko: "ko-KR",
    en: "en-US",
    zh: "zh-CN",
    id: "id-ID",
    hi: "hi-IN",
  }[language] ?? "en-US";
}

export function formatNumber(value, language = "ko") {
  return new Intl.NumberFormat(localeFor(language)).format(value);
}

export function formatClock(date, language = "ko") {
  return new Intl.DateTimeFormat(localeFor(language), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDuration(hours, minutes, language = "ko") {
  const paddedMinutes = String(minutes).padStart(2, "0");
  if (language === "ko") return `${hours}시간 ${paddedMinutes}분`;
  if (language === "zh") return `${hours}小时 ${paddedMinutes}分`;
  if (language === "id") return `${hours} jam ${paddedMinutes} menit`;
  if (language === "hi") return `${hours} घंटे ${paddedMinutes} मिनट`;
  return `${hours}h ${paddedMinutes}m`;
}

export function formatTime(hour, minute) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
