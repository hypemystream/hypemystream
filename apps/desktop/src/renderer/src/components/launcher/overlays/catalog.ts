import { STREAM_OVERLAY_CATALOG } from "@hms/stream-overlays";

export const OVERLAY_TYPE_META = {
  like_goal: {
    name: "Like goal",
    short: "A bar that fills with likes",
    long: "A bar for your LIVE's likes, from plain text to a glowing bar. A different goal for each game.",
    icon: "heartFill",
  },
  follower_alert: {
    name: "Follower alert",
    short: "Thanks new followers by name",
    long: "Thanks each new follower by name.",
    icon: "follow",
  },
  top_gifter: {
    name: "Top gifter",
    short: "Your biggest gifter this stream",
    long: "Your biggest gifter this stream.",
    icon: "crown",
  },
  top_gifters: {
    name: "Top gifters",
    short: "Your biggest gifters this stream",
    long: "Your biggest gifters this stream.",
    icon: "trophy",
  },
  top_liker: {
    name: "Top liker",
    short: "Who's tapping the most",
    long: "Who's tapping the most.",
    icon: "heart",
  },
  top_likers: {
    name: "Top likers",
    short: "The viewers tapping the most",
    long: "The viewers tapping the most.",
    icon: "heart",
  },
  top_gift: { name: "Top gift", short: "The biggest gift so far", long: "The biggest gift so far.", icon: "gift" },
  top_streak: {
    name: "Top streak",
    short: "The biggest gift combo",
    long: "The biggest gift combo.",
    icon: "flame",
  },
  last_follower: {
    name: "Last follower",
    short: "Your newest follower",
    long: "Your newest follower.",
    icon: "follow",
  },
  last_gifter: { name: "Last gifter", short: "Who sent the last gift", long: "Who sent the last gift.", icon: "gift" },
  last_sharer: {
    name: "Last sharer",
    short: "Who shared your LIVE last",
    long: "Who shared your LIVE last.",
    icon: "share",
  },
  last_liker: { name: "Last liker", short: "Who tapped last", long: "Who tapped last.", icon: "heart" },
  share_goal: {
    name: "Share goal",
    short: "A goal for shares",
    long: "A goal bar for shares.",
    icon: "share",
  },
  follower_goal: {
    name: "Follower goal",
    short: "A goal for new followers",
    long: "A goal bar for new followers.",
    icon: "follow",
  },
  coin_goal: {
    name: "Coin goal",
    short: "A goal for coins earned",
    long: "A goal bar for the coins you earn.",
    icon: "coin",
  },
  coin_jar: {
    name: "Coin jar",
    short: "Every gift drops into a glass jar",
    long: "Every gift drops into a glass jar as its own picture, bigger gifts bigger, until it overflows down the sides.",
    icon: "gift",
  },
  gift_rain: {
    name: "Gift rain",
    short: "Every gift falls from the top",
    long: "Every gift falls from the top of the screen as its own picture, with a golden shower for the big ones.",
    icon: "spark",
  },
  balloon_pop: {
    name: "Balloon pop",
    short: "Gifts blow up a balloon until it pops",
    long: "Every gift flies into a balloon and blows it up, until it pops in a shower of confetti and gifts.",
    icon: "heart",
  },
  king_of_the_hill: {
    name: "King of the hill",
    short: "The top gifter wears the crown",
    long: "The top gifter wears the crown until someone out-gifts them and steals it.",
    icon: "crown",
  },
};

export const OVERLAY_CATALOG = STREAM_OVERLAY_CATALOG.map((entry) => ({
  ...entry,
  meta: OVERLAY_TYPE_META[entry.id],
}));

export const READY_TYPES = OVERLAY_CATALOG.filter((entry) => entry.status === "ready");
OVERLAY_CATALOG.filter((entry) => entry.status !== "ready");

export const OVERLAY_GROUPS = [
  { id: "goals", name: "Goals" },
  { id: "alerts", name: "Alerts" },
  { id: "leaders", name: "Tops" },
  { id: "recent", name: "Latest" },
  { id: "gifts", name: "Gifts" },
];

export const POPULAR_TYPES = ["follower_alert", "top_gifters", "top_gift", "like_goal"];
