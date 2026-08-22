function isValidDate(value) {
  return value instanceof Date && Number.isFinite(value.getTime());
}

export function getAlarmCycleId(targetAt) {
  if (!isValidDate(targetAt)) return null;
  const date = [targetAt.getFullYear(), String(targetAt.getMonth() + 1).padStart(2, "0"), String(targetAt.getDate()).padStart(2, "0")].join("-");
  const time = [String(targetAt.getHours()).padStart(2, "0"), String(targetAt.getMinutes()).padStart(2, "0")].join(":");
  return `${date}T${time}`;
}

export function createAlarmAlert({ alarmOn, threshold, required, acknowledgedCycleId }) {
  if (!alarmOn || !required || required.quantity <= 0 || required.quantity > threshold) return null;
  const cycleId = getAlarmCycleId(required.targetAt);
  if (!cycleId || cycleId === acknowledgedCycleId) return null;
  return {
    cycleId,
    quantity: required.quantity,
    threshold,
    targetAt: required.targetAt,
  };
}
