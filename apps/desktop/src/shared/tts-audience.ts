const TTS_FAN_CLUB_MAX_LEVEL = 50;

export function clampFanClubLevel(value) {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return 1;
  return Math.min(TTS_FAN_CLUB_MAX_LEVEL, Math.max(1, Math.floor(n)));
}

export function ttsAudienceFromStored(allowedUsers, fanClubMinLevel) {
  const level = Number.parseInt(String(fanClubMinLevel ?? ""), 10);
  if (Number.isFinite(level) && level >= 1)
    return { allowedUsers: "fan_club", fanClubMinLevel: clampFanClubLevel(level) };
  const who = allowedUsers === "followers" || allowedUsers === "subscribers" ? allowedUsers : "all";
  return { allowedUsers: who, fanClubMinLevel: 1 };
}

export function ttsAudienceWrites(audience) {
  if (audience.allowedUsers === "fan_club") {
    return [
      { key: "fan_club_min_level", value: String(clampFanClubLevel(audience.fanClubMinLevel)) },
      { key: "allowed_users", value: "followers" },
    ];
  }
  return [
    { key: "allowed_users", value: audience.allowedUsers },
    { key: "fan_club_min_level", value: "0" },
  ];
}

export function ttsAudienceAllows(audience, sender) {
  switch (audience.allowedUsers) {
    case "followers":
      return sender.isFollower;
    case "subscribers":
      return sender.isSubscriber;
    case "fan_club":
      return (sender.fanClubLevel ?? 0) >= audience.fanClubMinLevel;
    default:
      return true;
  }
}
