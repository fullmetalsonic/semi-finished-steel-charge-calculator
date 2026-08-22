import { useEffect, useRef, useState } from "react";
import { createAlarmAlert } from "../domain/alarm.js";

export function useAlarmAlert({ alarmOn, threshold, required, acknowledgedCycleId, onRaise }) {
  const [activeAlert, setActiveAlert] = useState(null);
  const raisedCycleRef = useRef(null);

  useEffect(() => {
    if (!alarmOn) {
      setActiveAlert(null);
      return;
    }
    const alert = createAlarmAlert({ alarmOn, threshold, required, acknowledgedCycleId });
    if (!alert || raisedCycleRef.current === alert.cycleId) return;
    raisedCycleRef.current = alert.cycleId;
    setActiveAlert(alert);
    onRaise(alert);
  }, [acknowledgedCycleId, alarmOn, onRaise, required, threshold]);

  return {
    activeAlert,
    dismissAlert: () => setActiveAlert(null),
  };
}
