import path from "node:path";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { TICKET_IMAGE_TYPES, TICKET_IMAGE_MAX_BYTES, TICKET_IMAGE_MAX_COUNT } from "../shared/ipc-ticket-images";

const THUMB_WIDTH = 360;
const RAW_PREVIEW_MAX_BYTES = 1.5 * 1024 * 1024;
const MAX_REMEMBERED = 25;
function ticketImageType(fileName) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return TICKET_IMAGE_TYPES[ext] ?? null;
}
async function uploadTicketImageFile(deps, ticketId, filePath2) {
  const fileName = path.basename(filePath2);
  let size;
  try {
    size = (await deps.stat(filePath2)).size;
  } catch {
    return { ok: false, code: "FILE_UNREADABLE", message: "The file can no longer be read." };
  }
  if (size > TICKET_IMAGE_MAX_BYTES) return { ok: false, code: "FILE_TOO_LARGE", message: "File must be under 5 MB." };
  let buffer;
  try {
    buffer = await deps.readFile(filePath2);
  } catch {
    return { ok: false, code: "FILE_UNREADABLE", message: "The file can no longer be read." };
  }
  const type = ticketImageType(fileName) ?? "application/octet-stream";
  return deps.postAttachment(ticketId, new Blob([new Uint8Array(buffer)], { type }), fileName);
}

export function createTicketImageStore(deps) {
  const paths = new Map();
  const newToken = deps.newToken ?? randomUUID;
  const remember = (path2) => {
    const token = newToken();
    paths.set(token, path2);
    while (paths.size > MAX_REMEMBERED) {
      const oldest = paths.keys().next().value;
      if (oldest === undefined) break;
      paths.delete(oldest);
    }
    return token;
  };
  return {
    /** Open the picker for up to `room` more images (clamped to the ticket limit). */
    async pick(room) {
      const max = Math.max(0, Math.min(TICKET_IMAGE_MAX_COUNT, Math.floor(room)));
      if (max === 0) return { ok: false, code: "LIMIT_REACHED", message: "No more images can be added." };
      const files = await deps.pickFiles();
      if (!files || files.length === 0) return { ok: false, code: "CANCELLED", message: "No file selected." };
      const images = [];
      const rejected = [];
      let overLimit = 0;
      for (const path$1 of files) {
        const fileName = path.basename(path$1);
        const contentType = ticketImageType(fileName);
        if (!contentType) {
          rejected.push({ fileName, reason: "bad-type" });
          continue;
        }
        let size;
        try {
          size = (await deps.stat(path$1)).size;
        } catch {
          rejected.push({ fileName, reason: "unreadable" });
          continue;
        }
        if (size > TICKET_IMAGE_MAX_BYTES) {
          rejected.push({ fileName, reason: "too-large" });
          continue;
        }
        if (images.length >= max) {
          overLimit += 1;
          continue;
        }
        let thumbnail = null;
        try {
          thumbnail = deps.thumbnail(path$1, THUMB_WIDTH);
          if (!thumbnail && size <= RAW_PREVIEW_MAX_BYTES) {
            thumbnail = `data:${contentType};base64,${(await deps.readFile(path$1)).toString("base64")}`;
          }
        } catch {
          thumbnail = null;
        }
        images.push({ token: remember(path$1), fileName, fileSize: size, contentType, thumbnail });
      }
      return { ok: true, data: { images, rejected, overLimit } };
    },
    /** Upload a picked image to a ticket; the token is forgotten once it lands. */
    async upload(ticketId, token) {
      const path2 = paths.get(token);
      if (!path2) return { ok: false, code: "NOT_FOUND", message: "That image is no longer available." };
      const result = await uploadTicketImageFile(deps, ticketId, path2);
      if (result.ok) paths.delete(token);
      return result;
    },
    discard(tokens) {
      for (const token of tokens) paths.delete(token);
    },
  };
}

export const nodeFileDeps = {
  stat: (path2) => fs.promises.stat(path2),
  readFile: (path2) => fs.promises.readFile(path2),
};
