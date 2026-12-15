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

export function varianceTone(delta) {
  return Math.abs(delta) >= 10 ? "red" : Math.abs(delta) >= 5 ? "amber" : "green";
}

// Earlier runs are fixed lots. Only the final run can grow to fill the shift.
export function calculatePlan(settings, now) {
  const stages = [settings, ...(settings.extraStages ?? [])];
  const target = calculateRequired({ ...settings, now });
  let elapsed = 0;
  const rows = stages.map(({ pitchSeconds, remainingQuantity, changeMinutes }, index) => {
    const pitch = Number(pitchSeconds);
    const quantity = remainingQuantity === "" ? null : Number(remainingQuantity);
    const start = elapsed == null ? null : elapsed + Number(changeMinutes || 0) * 60;
    const valid = pitch >= 1 && Number.isFinite(pitch) && start != null;
    elapsed = valid && Number.isSafeInteger(quantity) && quantity >= 0 ? start + pitch * quantity : null;
    return { start, end: elapsed, pitch, quantity, limit: index === stages.length - 1 ? null : quantity, valid };
  });
  const duration = elapsed == null ? null : elapsed + Math.max(0, Number(settings.checkMinutes) || 0) * 60;
  const plan = { rows, duration, required: null, comparison: null };
  if (!target || rows.some((row, i) => !row.valid || (i < rows.length - 1 && row.end == null))) return plan;

  const counts = rows.map(({ start, pitch, limit }) =>
    Math.min(limit ?? Infinity, Math.max(0, Math.floor((target.availableSeconds - start) / pitch))));
  const quantity = counts.reduce((sum, n) => sum + n, 0);
  plan.required = { ...target, counts, quantity, tons: toOneDecimal(quantity * TON_PER_PIECE) };
  // Stop at a lot boundary if the next changeover or first piece cannot fit.
  plan.stop = 0;
  counts.forEach((count, index) => { if (count > 0) plan.stop = index; });
  if (duration != null) {
    const delta = quantity - rows.reduce((sum, row) => sum + row.quantity, 0);
    plan.comparison = { delta, tone: varianceTone(delta), tons: toOneDecimal(Math.abs(delta) * TON_PER_PIECE) };
  }
  return plan;
}
