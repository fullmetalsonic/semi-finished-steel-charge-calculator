export const TON_PER_PIECE = 1.8;
export const DEFAULT_ALARM_THRESHOLD = 100;
export const MAX_ALARM_THRESHOLD = 1_000_000;

export function normalizeAlarmThreshold(value, fallback = DEFAULT_ALARM_THRESHOLD) {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, MAX_ALARM_THRESHOLD) : fallback;
}

export function toOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

export function calculateRemaining({ quantity, pitchSeconds, checkMinutes, now }) {
  const parsedQuantity = Number(quantity);
  const pitch = Number(pitchSeconds);
  const check = Number(checkMinutes) || 0;

  if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0 || !Number.isFinite(pitch) || pitch <= 0) {
    return null;
  }

  const totalMinutes = (parsedQuantity * pitch) / 60 + Math.max(0, check);
  const endAt = new Date(now.getTime() + totalMinutes * 60_000);
  return {
    totalMinutes,
    hours: Math.floor(totalMinutes / 60),
    minutes: Math.floor(totalMinutes % 60),
    endAt,
  };
}

export function calculateRequired({ targetHour, targetMinute, pitchSeconds, checkMinutes, now }) {
  const hour = Number(targetHour);
  const minute = Number(targetMinute);
  const pitch = Number(pitchSeconds);
  const check = Number(checkMinutes) || 0;

  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59 || !Number.isFinite(pitch) || pitch <= 0) {
    return null;
  }

  const targetAt = new Date(now);
  targetAt.setHours(hour, minute, 0, 0);
  if (targetAt <= now) targetAt.setDate(targetAt.getDate() + 1);

  const availableSeconds = (targetAt.getTime() - now.getTime()) / 1000 - Math.max(0, check) * 60;
  const quantity = Math.max(0, Math.floor(availableSeconds / pitch));
  return {
    targetAt,
    availableSeconds,
    quantity,
    tons: toOneDecimal(quantity * TON_PER_PIECE),
  };
}
