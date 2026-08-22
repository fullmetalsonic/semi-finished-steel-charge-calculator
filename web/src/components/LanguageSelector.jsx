export function LanguageSelector({ mode, onChange, t }) {
  return (
    <label className="language-selector">
      <span>{t("languageLabel")}</span>
      <select value={mode} onChange={(event) => onChange(event.target.value)} aria-label={t("languageLabel")}>
        <option value="auto">{t("languageAuto")}</option>
        <option value="ko">{t("languageKorean")}</option>
        <option value="en">{t("languageEnglish")}</option>
      </select>
    </label>
  );
}
