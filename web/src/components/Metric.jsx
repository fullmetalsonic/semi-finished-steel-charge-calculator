export function Metric({ label, value, unit, tone = "ink", helper, large = false }) {
  return (
    <section className={`metric metric--${tone} ${large ? "metric--large" : ""}`}>
      <p className="metric__label">{label}</p>
      <p className="metric__value">
        {value}
        {unit && <span>{unit}</span>}
      </p>
      {helper && <p className="metric__helper">{helper}</p>}
    </section>
  );
}
