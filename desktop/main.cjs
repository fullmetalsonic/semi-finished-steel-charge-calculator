const { app, BrowserWindow, ipcMain, powerMonitor } = require("electron");
const path = require("node:path");
const { closeAlarmWindow, showAlarmWindow } = require("./alarm-window.cjs");

let mainWindow;

function raiseAlarmWindow(title, message, language) {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.show();
  mainWindow.focus();
  mainWindow.flashFrame(true);
  showAlarmWindow(BrowserWindow, {
    parent: mainWindow,
    title,
    message,
    language,
    onClosed: () => mainWindow?.flashFrame(false),
  });
  return true;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 780,
    minHeight: 620,
    title: "소재 잔량 계산기",
    backgroundColor: "#f7f8fa",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  const pagePath = app.isPackaged
    ? path.join(process.resourcesPath, "web", "index.html")
    : path.join(__dirname, "..", "web", "dist", "client", "index.html");
  mainWindow.loadFile(pagePath);
}

app.setAppUserModelId("com.sojaecalc.desktop");
app.whenReady().then(() => {
  ipcMain.on("desktop:releases", () => require("electron").shell.openExternal(
    "https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/latest"));
  ipcMain.on("desktop:set-window-title", (_event, title) => mainWindow?.setTitle(title));
  ipcMain.handle("desktop:raise-alarm", (_event, title, message, language) => raiseAlarmWindow(title, message, language));
  ipcMain.on("desktop:clear-alarm-attention", () => {
    closeAlarmWindow();
    mainWindow?.flashFrame(false);
  });
  powerMonitor.on("resume", () => mainWindow?.webContents.send("desktop:resume"));
  powerMonitor.on("unlock-screen", () => mainWindow?.webContents.send("desktop:resume"));
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
