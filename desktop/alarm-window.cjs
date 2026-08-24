const path = require("node:path");

let alarmWindow;

function isOpen() {
  return alarmWindow && !alarmWindow.isDestroyed();
}

function closeAlarmWindow() {
  if (isOpen()) alarmWindow.close();
}

function showAlarmWindow(BrowserWindow, { parent, title, message, language, onClosed }) {
  if (!isOpen()) {
    alarmWindow = new BrowserWindow({
      width: 460,
      height: 300,
      minWidth: 460,
      minHeight: 300,
      maxWidth: 460,
      maxHeight: 300,
      parent,
      modal: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      autoHideMenuBar: true,
      titleBarStyle: "default",
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    alarmWindow.on("closed", () => {
      alarmWindow = undefined;
      onClosed?.();
    });
  }

  alarmWindow.loadFile(path.join(__dirname, "alarm.html"), { query: { title, message, language } });
  alarmWindow.show();
  alarmWindow.moveTop();
  alarmWindow.focus();
  return alarmWindow;
}

module.exports = { closeAlarmWindow, showAlarmWindow };
