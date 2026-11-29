export function whoCopy(t, who, platform) {
  if (who === "followers") {
    return {
      label: t("Followers"),
      plain: t("Followers'"),
      meaning: t("Only viewers who follow you."),
      ends: t("if a follower sends it"),
      overrideLead: t("Their chat is read even if they're not a follower."),
    };
  }
  if (who === "fan_club") {
    return {
      label: t("Fan club"),
      plain: t("Fan club members'"),
      meaning: t("Only viewers in your TikTok fan club (they join with a Heart Me gift)."),
      ends: t("if a fan club member sends it"),
      overrideLead: t("Their chat is read even if they're not in your fan club."),
    };
  }
  if (who === "subscribers") {
    return platform === "youtube"
      ? {
          label: t("Members"),
          plain: t("Members'"),
          meaning: t("Only channel members."),
          ends: t("if a member sends it"),
          overrideLead: t("Their chat is read even if they're not a member."),
        }
      : {
          label: t("Super Fans"),
          plain: t("Super Fans'"),
          meaning: t("Only TikTok subscribers."),
          ends: t("if a Super Fan sends it"),
          overrideLead: t("Their chat is read even if they're not a subscriber."),
        };
  }
  return {
    label: t("All viewers"),
    plain: t("Everyone's"),
    meaning: t("Every viewer."),
    ends: t("from any viewer"),
    overrideLead: null,
  };
}

export function whoOptions(canFollow, canFanClub = false, current) {
  return ["all", "followers", "fan_club", "subscribers"].filter(
    (opt) =>
      opt === current ||
      opt === "all" ||
      opt === "subscribers" ||
      (opt === "followers" && canFollow) ||
      (opt === "fan_club" && canFanClub),
  );
}
