import { useEffect, useRef } from "react";
import { formatNumber, formatTime } from "../domain/format.js";

export function AlarmDialog({ alert, language, onConfirm, t }) {
  const confirmButton = useRef(null);

  useEffect(() => {
    confirmButton.current?.focus();
  }, []);

  return (
    <div className="alarm-dialog-backdrop" role="presentation">
      <section onKeyDown={e=>{if(e.key==="Tab"){e.preventDefault();confirmButton.current?.focus();}}} className="alarm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="alarm-dialog-title" aria-describedby="alarm-dialog-description">
        <p className="alarm-dialog__eyebrow">{t("alertEyebrow")}</p>
        <h2 id="alarm-dialog-title">{t("alertTitle")}</h2>
        <p id="alarm-dialog-description">
          {t("alertDescription", {
            time: formatTime(alert.targetAt.getHours(), alert.targetAt.getMinutes()),
            quantity: formatNumber(alert.quantity, language),
          })}
        </p>
        <dl className="alarm-dialog__summary">
          <div><dt>{t("configuredThreshold")}</dt><dd>{formatNumber(alert.threshold, language)} {t("chargesOrLess")}</dd></div>
          <div><dt>{t("currentRequiredCharges")}</dt><dd>{formatNumber(alert.quantity, language)} {t("charges")}</dd></div>
        </dl>
        <button ref={confirmButton} type="button" onClick={onConfirm}>{t("confirm")}</button>
      </section>
    </div>
  );
}
