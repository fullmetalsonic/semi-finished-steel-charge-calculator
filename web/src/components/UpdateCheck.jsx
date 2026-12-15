import { useEffect, useState } from "react";
import { checkRelease } from "../domain/release.js";

export function UpdateCheck({ t }) {
  const [result, setResult] = useState();
  const [open, setOpen] = useState(false);
  async function refresh() {
    setResult(undefined);
    setResult(await checkRelease(__VERSION__));
  }
  useEffect(() => { refresh(); }, []);
  return <div className="updates" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  }} onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
    <button aria-expanded={open} onClick={() => setOpen(!open)}>
      v{__VERSION__} {result?.newer ? "↑ " + t("newer") : "▾"}
    </button>
    {open && <div>
      <span role="status">{t("latest")} · {result ? "v" + result.latest + " · " + t(result.newer ? "newer" : "current")
        : result === undefined ? "…" : t("unavailable")}</span>
      <button disabled={result === undefined} onClick={refresh}>{t("checkUpdate")}</button>
      <button onClick={() => (window.AndroidBridge || window.desktopBridge).openReleases()}>{t("releases")}</button>
    </div>}
  </div>;
}
