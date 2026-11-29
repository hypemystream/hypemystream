import { screen } from "electron";
export const QUIET_MIN_SIZE = { width: 1100, height: 720 };
export const QUIET_TITLE_BAR = { color: "#121316", symbolColor: "#b4b7be", height: 64 };

export function applyMainWindowLayout(win) {
  if (win.isDestroyed()) return;
  win.setResizable(true);
  win.setMaximizable(true);
  win.setMinimumSize(QUIET_MIN_SIZE.width, QUIET_MIN_SIZE.height);
  const area = screen.getDisplayMatching(win.getBounds()).workArea;
  const width = Math.min(area.width, Math.max(QUIET_MIN_SIZE.width, Math.round(area.width * 0.8)));
  const height = Math.min(area.height, Math.max(QUIET_MIN_SIZE.height, Math.round(area.height * 0.8)));
  win.setBounds({
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    width,
    height,
  });
  win.maximize();
  if (process.platform !== "darwin") win.setTitleBarOverlay(QUIET_TITLE_BAR);
}
