function localeFor(language) {
  return language === "ko" ? "ko-KR" : "en-US";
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
  return language === "ko"
    ? `${hours}시간 ${String(minutes).padStart(2, "0")}분`
    : `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function formatTime(hour, minute) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
