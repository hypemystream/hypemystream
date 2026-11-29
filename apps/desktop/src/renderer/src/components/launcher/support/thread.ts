const DISCORD_URL = "https://discord.hypemystream.com";
export const DISCORD_LABEL = "discord.hypemystream.com";
export const SUBJECT_MAX = 200;
export const BODY_MAX = 5000;
export const IMAGES_PER_TICKET = 5;
const AUTO_IMAGE_BODY = "Shared an image";
const STATUS = {
  open: { tone: "open", label: "Open" },
  in_progress: { tone: "prog", label: "In progress" },
  waiting: { tone: "wait", label: "Waiting on you" },
  closed: { tone: "closed", label: "Closed" },
};
export const STATUS_ORDER = ["open", "in_progress", "waiting", "closed"];

export function statusInfo(status, t) {
  const known = STATUS[status];
  return known ? { tone: known.tone, label: t(known.label) } : { tone: "other", label: status };
}

export const isClosed = (ticket) => ticket.status === "closed";
const time = (iso) => {
  const value = Date.parse(iso);
  return Number.isNaN(value) ? 0 : value;
};

export function sortTickets(tickets) {
  return [...tickets].sort(
    (a, b) =>
      time(b.updatedAt) - time(a.updatedAt) || time(b.createdAt) - time(a.createdAt) || a.id.localeCompare(b.id),
  );
}

export function sortMessages(messages) {
  return [...messages].sort((a, b) => time(a.createdAt) - time(b.createdAt) || a.id.localeCompare(b.id));
}

export function filterCounts(tickets) {
  const closed = tickets.filter(isClosed).length;
  return { all: tickets.length, open: tickets.length - closed, closed };
}

export function unreadFor(ticket, unread) {
  const polled = unread?.[ticket.id];
  return Math.max(0, polled ?? ticket.unreadCount ?? 0);
}

export function defaultTicketId(tickets, unread) {
  return (
    tickets.find((ticket) => unreadFor(ticket, unread) > 0)?.id ??
    tickets.find((ticket) => !isClosed(ticket))?.id ??
    tickets[0]?.id ??
    null
  );
}

export function imageCount(ticket) {
  return ticket.messages.reduce((sum, message) => sum + (message.attachments?.length ?? 0), 0);
}

function isOwnMessage(message, userId) {
  if (message.authorKind) return message.authorKind === "customer";
  return message.authorId != null && message.authorId === userId;
}
const isSystemMessage = (message) => message.authorKind === "system";

export function agentName(message) {
  if (message.authorKind !== "agent") return null;
  const name = message.authorName?.trim();
  return name ? name : null;
}

export function firstNewMessageId(messages, userId, unread) {
  if (unread <= 0) return null;
  const theirs = messages.filter((message) => !isOwnMessage(message, userId));
  if (theirs.length === 0) return null;
  return theirs[Math.max(0, theirs.length - unread)].id;
}

export function hidesBody(message) {
  return (message.attachments?.length ?? 0) > 0 && message.body.trim() === AUTO_IMAGE_BODY;
}

export function buildUnits(messages, userId, firstNewId) {
  let lastDay = "";
  return messages.map((message) => {
    const day = new Date(message.createdAt).toDateString();
    const newDay = day !== lastDay;
    lastDay = day;
    return {
      message,
      self: isOwnMessage(message, userId),
      system: isSystemMessage(message),
      newDay,
      firstNew: message.id === firstNewId,
    };
  });
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
const DAY_MS = 86400000;
function daysAgo(date, now) {
  return Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
}
function clockTime(iso, locale) {
  return new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
}
function shortDate(date, now, locale) {
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export function rowTime(iso, now, locale, t) {
  const date = new Date(iso);
  const ago = daysAgo(date, now);
  if (ago <= 0) return clockTime(iso, locale);
  if (ago === 1) return t("Yesterday");
  return shortDate(date, now, locale);
}

export function dayMonth(iso, now, locale) {
  return shortDate(new Date(iso), now, locale);
}

export function openedOn(iso, now, locale) {
  const date = new Date(iso);
  return date.toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export function dayLabel(iso, now, locale, t) {
  const date = new Date(iso);
  const ago = daysAgo(date, now);
  if (ago <= 0) return t("Today");
  if (ago === 1) return t("Yesterday");
  return date.toLocaleDateString(locale, {
    weekday: "long",
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export function formatFileSize(bytes, t) {
  if (bytes < 1024) return t("{size} B", { size: bytes });
  if (bytes < 1024 * 1024) return t("{size} KB", { size: (bytes / 1024).toFixed(1) });
  return t("{size} MB", { size: (bytes / (1024 * 1024)).toFixed(1) });
}

export function retryMinutes(message) {
  const match = /(\d+)\s*seconds?/i.exec(message);
  if (!match) return null;
  return Math.max(1, Math.ceil(Number(match[1]) / 60));
}

export function sizeTokens(width, height) {
  const w = [width <= 1700 && "le1700", width <= 1280 && "le1280"].filter(Boolean).join(" ");
  const h = [
    height <= 885 && "le885",
    height <= 836 && "le836",
    height <= 796 && "le796",
    height <= 696 && "le696",
    height <= 600 && "le600",
  ]
    .filter(Boolean)
    .join(" ");
  return { w, h };
}
