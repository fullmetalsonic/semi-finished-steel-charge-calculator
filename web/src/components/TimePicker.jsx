import { formatTime } from "../domain/format.js";

const PRESETS = [
  { hour: 6, minute: 25 },
  { hour: 18, minute: 25 },
];
const HOURS = Array.from({ length: 24 }, (_, index) => index);
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);

export function TimePicker({ hour, minute, onChange, open, onToggle, onClose, t }) {
  const selectPreset = (preset) => {
    onChange(preset);
    onClose();
  };

  return (
    <section className="time-picker" aria-label={t("targetFinish")}>
      <p className="time-picker__label">{t("targetFinish")}</p>
      <button className="time-picker__trigger" type="button" onClick={onToggle} aria-expanded={open}>
        <strong>{formatTime(hour, minute)}</strong>
        <span>{t("select")}</span>
      </button>
      {open && (
        <div className="time-picker__panel" role="dialog" aria-label={t("targetFinish")}>
          <div className="time-picker__presets">
            {PRESETS.map((preset) => {
              const selected = preset.hour === hour && preset.minute === minute;
              return (
                <button className={selected ? "is-selected" : ""} type="button" key={formatTime(preset.hour, preset.minute)} onClick={() => selectPreset(preset)}>
                  {formatTime(preset.hour, preset.minute)}
                </button>
              );
            })}
          </div>
          <div className="time-picker__columns">
            <div>
              <p>{t("hour")}</p>
              <div className="time-picker__grid time-picker__grid--hours">
                {HOURS.map((candidate) => (
                  <button className={candidate === hour ? "is-selected" : ""} type="button" key={candidate} onClick={() => onChange({ hour: candidate, minute })}>
                    {String(candidate).padStart(2, "0")}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p>{t("minute")}</p>
              <div className="time-picker__grid time-picker__grid--minutes">
                {MINUTES.map((candidate) => (
                  <button className={candidate === minute ? "is-selected" : ""} type="button" key={candidate} onClick={() => onChange({ hour, minute: candidate })}>
                    {String(candidate).padStart(2, "0")}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button className="time-picker__close" type="button" onClick={onClose}>{t("apply")}</button>
        </div>
      )}
    </section>
  );
}
