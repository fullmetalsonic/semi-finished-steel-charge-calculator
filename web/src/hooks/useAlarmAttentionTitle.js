import { useEffect } from "react";

const ALERT_FRAME_INTERVAL_MS = 800;

export function useAlarmAttentionTitle({ active, baseTitle, frames }) {
  useEffect(() => {
    if (active) return undefined;
    document.title = baseTitle;
    window.desktopBridge?.setWindowTitle?.(baseTitle);
    return undefined;
  }, [active, baseTitle]);

  useEffect(() => {
    if (!active) return undefined;
    let frameIndex = 0;
    const applyTitle = () => {
      const title = frames[frameIndex];
      document.title = title;
      window.desktopBridge?.setWindowTitle?.(title);
      frameIndex = (frameIndex + 1) % frames.length;
    };

    applyTitle();
    const intervalId = window.setInterval(applyTitle, ALERT_FRAME_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [active, frames]);
}
