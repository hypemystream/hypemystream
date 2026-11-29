const NEW_DRAFT = {
  name: "",
  enabled: true,
  trigger: "gift",
  giftId: null,
  chatCommand: "",
  url: "",
  method: "POST",
  cooldownMs: 500,
  audioUploadId: null,
  volume: 1,
  repeatSoundOnCombo: false,
  profileId: "default",
};

export function draftOf(m, preset) {
  if (!m) return { ...NEW_DRAFT, ...preset };
  return {
    profileId: m.profileId ?? "default",
    name: m.name ?? "",
    enabled: m.enabled,
    trigger: m.trigger,
    giftId: m.giftId,
    chatCommand: m.chatCommand ?? "",
    url: m.url,
    method: m.method,
    cooldownMs: m.cooldownMs,
    audioUploadId: m.audioUploadId,
    volume: m.volume,
    repeatSoundOnCombo: m.repeatSoundOnCombo,
  };
}

export function sameDraft(a, b) {
  return Object.keys(a).every((k) => a[k] === b[k]);
}

export function checkDraft(d) {
  const url = d.url.trim();
  if (!url) return { field: "url", message: "Enter a URL." };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { field: "url", message: "URL must start with http:// or https://" };
    }
  } catch {
    return { field: "url", message: "URL is not valid." };
  }
  if (d.trigger === "chat_command" && d.chatCommand.trim().length === 0) {
    return { field: "chatCommand", message: "Enter the chat command to match." };
  }
  return null;
}

export function savePayload(d) {
  const name = d.name.trim().slice(0, 80);
  return {
    name: name.length > 0 ? name : null,
    trigger: d.trigger,
    giftId: d.trigger === "gift" ? d.giftId : null,
    chatCommand: d.trigger === "chat_command" ? d.chatCommand.trim().toLowerCase() : null,
    url: d.url.trim(),
    method: d.method,
    cooldownMs: d.cooldownMs,
    audioUploadId: d.audioUploadId,
    volume: d.volume,
    repeatSoundOnCombo: d.repeatSoundOnCombo,
    profileId: d.profileId,
  };
}
