export function NumberField({ id, label, value, onChange, unit, min = 0, step = 1, emphasized = false, compact = false }) {
  return (
    <label className={`number-field ${emphasized ? "number-field--emphasized" : ""} ${compact ? "number-field--compact" : ""}`} htmlFor={id}>
      <span className="number-field__label">{label}</span>
      <span className="number-field__control">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          step={step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <span className="number-field__unit">{unit}</span>
      </span>
    </label>
  );
}
