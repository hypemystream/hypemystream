export const EMPTY_NEW_TICKET = { title: "", body: "", images: [] };
const EMPTY = EMPTY_NEW_TICKET;
const replies = new Map();
let newDraft = EMPTY;
let failedUploads = null;
let pendingCompose = false;

export const drafts = {
  reply: (ticketId) => replies.get(ticketId) ?? "",
  setReply: (ticketId, text2) => {
    if (text2) replies.set(ticketId, text2);
    else replies.delete(ticketId);
  },
  newTicket: () => newDraft,
  setNewTicket: (draft) => {
    newDraft = draft;
  },
  clearNewTicket: () => {
    newDraft = EMPTY;
  },
  hasNewTicketText: () => Boolean(newDraft.title.trim() || newDraft.body.trim()),
  /** The first unsent text anywhere on the page (for the reload confirmation), or null. */
  anyUnsent: () => {
    for (const text2 of replies.values()) if (text2.trim()) return text2.trim();
    if (newDraft.body.trim()) return newDraft.body.trim();
    if (newDraft.title.trim()) return newDraft.title.trim();
    return null;
  },
  noteFailedUploads: (ticketId, count) => {
    failedUploads = count > 0 ? { ticketId, count } : null;
  },
  /** How many screenshots didn't attach to this ticket (once; 0 when none). */
  takeFailedUploads: (ticketId) => {
    if (failedUploads?.ticketId !== ticketId) return 0;
    const { count } = failedUploads;
    failedUploads = null;
    return count;
  },
  requestCompose: () => {
    pendingCompose = true;
  },
  takeCompose: () => {
    const value = pendingCompose;
    pendingCompose = false;
    return value;
  },
  /** Tests only. */
  reset: () => {
    replies.clear();
    newDraft = EMPTY;
    failedUploads = null;
    pendingCompose = false;
  },
};
