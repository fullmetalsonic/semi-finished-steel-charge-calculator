import { useEffect, useRef } from "react";
import { formatNumber, formatTime } from "../domain/format.js";

export function AlarmDialog({ alert, onConfirm }) {
  const confirmButton = useRef(null);

  useEffect(() => {
    confirmButton.current?.focus();
  }, []);

  return (
    <div className="alarm-dialog-backdrop" role="presentation">
      <section className="alarm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="alarm-dialog-title" aria-describedby="alarm-dialog-description">
        <p className="alarm-dialog__eyebrow">잔량 최종 확인</p>
        <h2 id="alarm-dialog-title">알림 기준에 도달했습니다</h2>
        <p id="alarm-dialog-description">
          목표 종료 시각 <strong>{formatTime(alert.targetAt.getHours(), alert.targetAt.getMinutes())}</strong>까지
          필요한 소재 수가 <strong>{formatNumber(alert.quantity)}본</strong>입니다.
        </p>
        <dl className="alarm-dialog__summary">
          <div><dt>설정 기준</dt><dd>{formatNumber(alert.threshold)}본 이하</dd></div>
          <div><dt>현재 필요 소재 수</dt><dd>{formatNumber(alert.quantity)}본</dd></div>
        </dl>
        <button ref={confirmButton} type="button" onClick={onConfirm}>확인</button>
      </section>
    </div>
  );
}
