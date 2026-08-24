import { LANGUAGE_OPTIONS } from "../domain/i18n.js";

export function LanguageSelector({ mode, onChange, t }) {
  return (
    <label className="language-selector">
      <span>{t("languageLabel")}</span>
      <select value={mode} onChange={(event) => onChange(event.target.value)} aria-label={t("languageLabel")}>
        {LANGUAGE_OPTIONS.map(({ value, labelKey }) => (
          <option key={value} value={value}>{t(labelKey)}</option>
        ))}
      </select>
    </label>
  );
}
