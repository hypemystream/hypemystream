import { IpcError } from "@hms/query-client";

export function setupIpcErrorMessage(err, t2, fallback) {
  if (err instanceof IpcError && err.code === "INSTALL_PATH_WRITE_CANCELLED") {
    return t2("Administrator permission was declined. Accept the Windows prompt to install into this game folder.");
  }
  if (err instanceof IpcError && err.code === "INSTALL_PATH_NOT_WRITABLE") {
    return t2("This game folder is read-only. Accept the Windows administrator prompt, then try again.");
  }
  if (err instanceof IpcError && err.code === "XBOX_ANTICHEAT_UNSUPPORTED") {
    return t2(
      "This Game Pass copy is protected by anti-cheat and isn't supported — use the Steam version to play with mods.",
    );
  }
  if (err instanceof IpcError && err.code === "STEAM_COPY_REQUIRED") {
    return t2(
      "This is the Xbox app or Microsoft Store copy. Only the Steam version works with HypeMyStream, so install it from Steam and pick that folder.",
    );
  }
  if (err instanceof IpcError && err.code === "EPIC_ANTICHEAT_UNSUPPORTED") {
    return t2(
      "This Epic Games copy is protected by anti-cheat and isn't supported — use the Steam version to play with mods.",
    );
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
