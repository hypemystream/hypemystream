import { BrowserWindow } from "electron";

let mainWindow = null;

export function setMainWindow(win) {
  mainWindow = win;
}

export function getMainWindow() {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
}

export function sendToMainWindow(channel, data) {
  const win = getMainWindow();
  if (win) {
    win.webContents.send(channel, data);
    return;
  }
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) {
      w.webContents.send(channel, data);
    }
  }
}
