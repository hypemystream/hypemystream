import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("towerBridge", {
  onLiveEvent(callback) {
    const handler = (_event, liveEvent) => callback(liveEvent);
    ipcRenderer.on("live-event", handler);
    return () => ipcRenderer.removeListener("live-event", handler);
  },
  // The host owns updates + window chrome; expose only its presentation state to the renderer.
  onUpdateStatus(_callback) {},
  onFullScreen(callback) {
    const handler = (_event, isFullScreen) => callback(isFullScreen);
    ipcRenderer.on("host-fullscreen", handler);
    return () => ipcRenderer.removeListener("host-fullscreen", handler);
  },
  downloadUpdate() {},
  installUpdate() {},
});
