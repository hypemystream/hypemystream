let unsaved = null;

export function noteTtsEnabledSave(value, saved) {
  unsaved = saved ? null : value;
}

export function resolveTtsEnabled(saved) {
  return unsaved ?? saved !== "false";
}

export function clearUnsavedTtsEnabled() {
  unsaved = null;
}
