import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("__jumpscareIPC", {
  onShow: (callback) => {
    ipcRenderer.on("jumpscare:show-overlay", (_event, data) => callback(data));
  },
  hideOverlay: () => {
    ipcRenderer.send("jumpscare:hide-overlay");
  },
});
