const TICKET_IMAGE_MAX_COUNT = 5;

export async function pickTicketImages(already, t) {
  const room = TICKET_IMAGE_MAX_COUNT - already;
  if (room <= 0) return { images: [], note: null };
  let result;
  try {
    result = await window.api.pickTicketImages(room);
  } catch {
    return { images: [], note: t("Couldn't open your images. Try again.") };
  }
  if (!result.ok) {
    if (result.code === "CANCELLED" || result.code === "LIMIT_REACHED") return { images: [], note: null };
    return { images: [], note: t("Couldn't open your images. Try again.") };
  }
  const { images, rejected, overLimit } = result.data;
  const notes = [];
  const tooLarge = rejected.filter((r) => r.reason === "too-large");
  const badType = rejected.filter((r) => r.reason === "bad-type");
  const unreadable = rejected.filter((r) => r.reason === "unreadable");
  if (tooLarge.length === 1) notes.push(t("{name} is over 5 MB.", { name: tooLarge[0]?.fileName ?? "" }));
  else if (tooLarge.length > 1) notes.push(t("{count} images are over 5 MB.", { count: tooLarge.length }));
  if (badType.length) notes.push(t("Images can be PNG, JPG, GIF or WebP."));
  if (unreadable.length) notes.push(t("{count} couldn't be read.", { count: unreadable.length }));
  if (overLimit)
    notes.push(
      t("Up to {max} images per ticket: {count} left out.", { max: TICKET_IMAGE_MAX_COUNT, count: overLimit }),
    );
  return { images, note: notes.length ? notes.join(" ") : null };
}

export async function uploadPickedTicketImage(ticketId, token) {
  try {
    const result = await window.api.uploadPickedTicketImage(ticketId, token);
    return result.ok;
  } catch {
    return false;
  }
}

export function forgetTicketImages(tokens) {
  if (tokens.length === 0) return;
  try {
    void window.api.discardPickedTicketImages(tokens).catch(() => undefined);
  } catch {}
}
