const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopBridge", {
  openReleases: () => ipcRenderer.send("desktop:releases"),
  setWindowTitle: (title) => ipcRenderer.send("desktop:set-window-title", title),
  raiseAlarm: (title, message, language) => ipcRenderer.invoke("desktop:raise-alarm", title, message, language),
  clearAlarmAttention: () => ipcRenderer.send("desktop:clear-alarm-attention"),
  onResume: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("desktop:resume", listener);
    return () => ipcRenderer.removeListener("desktop:resume", listener);
  },
});
