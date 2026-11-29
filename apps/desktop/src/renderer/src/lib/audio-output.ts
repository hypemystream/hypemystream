let configuredDeviceId = null;

export async function initializeAudioOutput() {
  try {
    const result = await window.api.getAudioOutput();
    configuredDeviceId = result.ok ? result.data.deviceId : null;
  } catch {
    configuredDeviceId = null;
  }
}

export function setConfiguredAudioOutput(deviceId) {
  configuredDeviceId = deviceId;
}

export async function listAudioOutputDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    let unnamed = 0;
    return devices
      .filter((device) => device.kind === "audiooutput" && device.deviceId !== "default")
      .map((device) => ({
        deviceId: device.deviceId,
        label: device.label || `Audio output ${++unnamed}`,
      }));
  } catch {
    return [];
  }
}

export function playOnConfiguredAudioOutput(audio) {
  const deviceId = configuredDeviceId;
  if (!deviceId || typeof audio.setSinkId !== "function") return audio.play();
  return audio
    .setSinkId(deviceId)
    .catch(() => audio.setSinkId("").catch(() => {}))
    .then(() => audio.play());
}
