export function formatNumber(value) {
  return new Intl.NumberFormat("ko-KR").format(value);
}

export function formatClock(date) {
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDuration(hours, minutes) {
  return `${hours}시간 ${String(minutes).padStart(2, "0")}분`;
}

export function formatTime(hour, minute) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
