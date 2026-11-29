import { app } from "electron";
import path from "node:path";

const DEV_USER_DATA_DIR_NAME = "hypemystream-dev";
if (!app.isPackaged) {
  app.setPath(
    "userData",
    process.env.HMS_DEV_USER_DATA_DIR || path.join(app.getPath("appData"), DEV_USER_DATA_DIR_NAME),
  );
}
