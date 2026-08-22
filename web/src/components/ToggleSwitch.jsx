export function ToggleSwitch({ checked, label, onChange }) {
  return (
    <button
      className={`toggle-switch ${checked ? "is-on" : ""}`}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
    >
      <span className="toggle-switch__thumb" aria-hidden="true" />
    </button>
  );
}
