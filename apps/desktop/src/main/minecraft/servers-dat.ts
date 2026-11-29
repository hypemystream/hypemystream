import path from "node:path";
import { readFile, mkdir, copyFile, writeFile, rename, rm } from "node:fs/promises";
import fs from "node:fs";

const TAG = {
  End: 0,
  Byte: 1,
  Short: 2,
  Int: 3,
  Long: 4,
  Float: 5,
  Double: 6,
  ByteArray: 7,
  String: 8,
  List: 9,
  Compound: 10,
  IntArray: 11,
  LongArray: 12,
};
const MAX_DEPTH = 512;
function decodeMutf8(buf) {
  let out = "";
  let i = 0;
  while (i < buf.length) {
    const a = buf[i++];
    if (a < 128) {
      out += String.fromCharCode(a);
    } else if ((a & 224) === 192 && i < buf.length) {
      out += String.fromCharCode(((a & 31) << 6) | (buf[i++] & 63));
    } else if ((a & 240) === 224 && i + 1 < buf.length) {
      out += String.fromCharCode(((a & 15) << 12) | ((buf[i++] & 63) << 6) | (buf[i++] & 63));
    } else {
      throw new Error("Malformed modified UTF-8 string");
    }
  }
  return out;
}
function encodeMutf8(s) {
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 1 && c <= 127) bytes.push(c);
    else if (c <= 2047) bytes.push(192 | (c >> 6), 128 | (c & 63));
    else bytes.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
  }
  if (bytes.length > 65535) throw new Error("NBT string too long");
  return Buffer.from(bytes);
}
class Reader {
  constructor(buf) {
    this.buf = buf;
  }
  offset = 0;
  need(n) {
    if (n < 0 || this.offset + n > this.buf.length) throw new Error("Unexpected end of NBT data");
  }
  u8() {
    this.need(1);
    return this.buf.readUInt8(this.offset++);
  }
  i32() {
    this.need(4);
    const v = this.buf.readInt32BE(this.offset);
    this.offset += 4;
    return v;
  }
  string() {
    this.need(2);
    const len = this.buf.readUInt16BE(this.offset);
    this.offset += 2;
    this.need(len);
    const s = decodeMutf8(this.buf.subarray(this.offset, this.offset + len));
    this.offset += len;
    return s;
  }
  payload(type, depth) {
    if (depth > MAX_DEPTH) throw new Error("NBT nested too deeply");
    const start = this.offset;
    const tag = this.payloadInner(type, depth);
    tag.raw = this.buf.subarray(start, this.offset);
    return tag;
  }
  payloadInner(type, depth) {
    const b = this.buf;
    switch (type) {
      case TAG.Byte:
        this.need(1);
        return { type, value: b.readInt8(this.offset++) };
      case TAG.Short: {
        this.need(2);
        const value = b.readInt16BE(this.offset);
        this.offset += 2;
        return { type, value };
      }
      case TAG.Int:
        return { type, value: this.i32() };
      case TAG.Long: {
        this.need(8);
        const value = b.readBigInt64BE(this.offset);
        this.offset += 8;
        return { type, value };
      }
      case TAG.Float: {
        this.need(4);
        const value = b.readFloatBE(this.offset);
        this.offset += 4;
        return { type, value };
      }
      case TAG.Double: {
        this.need(8);
        const value = b.readDoubleBE(this.offset);
        this.offset += 8;
        return { type, value };
      }
      case TAG.ByteArray: {
        const len = this.i32();
        this.need(len);
        const value = Buffer.from(b.subarray(this.offset, this.offset + len));
        this.offset += len;
        return { type, value };
      }
      case TAG.String:
        return { type, value: this.string() };
      case TAG.List: {
        const elementType = this.u8();
        const len = this.i32();
        if (len < 0) throw new Error("Negative NBT list length");
        if (len > 0 && (elementType === TAG.End || elementType > TAG.LongArray)) {
          throw new Error(`Invalid NBT list element type ${elementType}`);
        }
        const value = [];
        for (let i = 0; i < len; i++) value.push(this.payload(elementType, depth + 1));
        return { type, elementType, value };
      }
      case TAG.Compound: {
        const value = [];
        for (;;) {
          const childType = this.u8();
          if (childType === TAG.End) break;
          if (childType > TAG.LongArray) throw new Error(`Invalid NBT tag type ${childType}`);
          const name = this.string();
          value.push([name, this.payload(childType, depth + 1)]);
        }
        return { type, value };
      }
      case TAG.IntArray: {
        const len = this.i32();
        this.need(len * 4);
        const value = [];
        for (let i = 0; i < len; i++) value.push(this.i32());
        return { type, value };
      }
      case TAG.LongArray: {
        const len = this.i32();
        this.need(len * 8);
        const value = [];
        for (let i = 0; i < len; i++) {
          value.push(b.readBigInt64BE(this.offset));
          this.offset += 8;
        }
        return { type, value };
      }
      default:
        throw new Error(`Invalid NBT tag type ${type}`);
    }
  }
}
function readNbt(buf) {
  if (buf.length >= 2 && buf[0] === 31 && buf[1] === 139) throw new Error("NBT data is gzip-compressed");
  const r = new Reader(buf);
  const type = r.u8();
  if (type !== TAG.Compound) throw new Error(`NBT root must be a compound, got type ${type}`);
  const name = r.string();
  const tag = r.payload(TAG.Compound, 0);
  if (r.offset !== buf.length) throw new Error("Trailing bytes after the NBT root");
  return { name, tag };
}
function writePayload(tag, out) {
  if (tag.raw) {
    out.push(tag.raw);
    return;
  }
  switch (tag.type) {
    case TAG.Byte:
      out.push(Buffer.from([tag.value & 255]));
      return;
    case TAG.Short: {
      const b = Buffer.alloc(2);
      b.writeInt16BE(tag.value);
      out.push(b);
      return;
    }
    case TAG.Int: {
      const b = Buffer.alloc(4);
      b.writeInt32BE(tag.value);
      out.push(b);
      return;
    }
    case TAG.Long: {
      const b = Buffer.alloc(8);
      b.writeBigInt64BE(tag.value);
      out.push(b);
      return;
    }
    case TAG.Float: {
      const b = Buffer.alloc(4);
      b.writeFloatBE(tag.value);
      out.push(b);
      return;
    }
    case TAG.Double: {
      const b = Buffer.alloc(8);
      b.writeDoubleBE(tag.value);
      out.push(b);
      return;
    }
    case TAG.ByteArray: {
      const b = Buffer.alloc(4);
      b.writeInt32BE(tag.value.length);
      out.push(b, tag.value);
      return;
    }
    case TAG.String:
      writeString(tag.value, out);
      return;
    case TAG.List: {
      const elementType = tag.value.length === 0 ? tag.elementType : tag.value[0].type;
      const b = Buffer.alloc(5);
      b.writeUInt8(elementType, 0);
      b.writeInt32BE(tag.value.length, 1);
      out.push(b);
      for (const item of tag.value) {
        if (item.type !== elementType) throw new Error("NBT list elements must share one type");
        writePayload(item, out);
      }
      return;
    }
    case TAG.Compound:
      for (const [name, child] of tag.value) {
        out.push(Buffer.from([child.type]));
        writeString(name, out);
        writePayload(child, out);
      }
      out.push(Buffer.from([TAG.End]));
      return;
    case TAG.IntArray: {
      const b = Buffer.alloc(4 + tag.value.length * 4);
      b.writeInt32BE(tag.value.length, 0);
      tag.value.forEach((v, i) => b.writeInt32BE(v, 4 + i * 4));
      out.push(b);
      return;
    }
    case TAG.LongArray: {
      const b = Buffer.alloc(4 + tag.value.length * 8);
      b.writeInt32BE(tag.value.length, 0);
      tag.value.forEach((v, i) => b.writeBigInt64BE(v, 4 + i * 8));
      out.push(b);
      return;
    }
  }
}
function writeString(s, out) {
  const bytes = encodeMutf8(s);
  const len = Buffer.alloc(2);
  len.writeUInt16BE(bytes.length);
  out.push(len, bytes);
}
function writeNbt(root) {
  const out = [Buffer.from([TAG.Compound])];
  writeString(root.name, out);
  writePayload(root.tag, out);
  return Buffer.concat(out);
}
const SERVERS_DAT = "servers.dat";
const SERVERS_DAT_BACKUP = "servers.dat.hms-backup";
function stringField(compound, key) {
  const tag = compound.value.find(([name]) => name === key)?.[1];
  return tag?.type === TAG.String ? tag.value : undefined;
}
function normalizeIp(ip) {
  return ip.trim().toLowerCase();
}
function listServerEntries(root) {
  const servers = root.tag.value.find(([name]) => name === "servers")?.[1];
  if (servers?.type !== TAG.List) return [];
  return servers.value.flatMap((entry) => {
    if (entry.type !== TAG.Compound) return [];
    const ip = stringField(entry, "ip");
    return ip === undefined ? [] : [{ name: stringField(entry, "name") ?? "", ip }];
  });
}
function newEntry(entry) {
  return {
    type: TAG.Compound,
    value: [
      ["name", { type: TAG.String, value: entry.name }],
      ["ip", { type: TAG.String, value: entry.ip }],
    ],
  };
}

export async function ensureServerEntry(minecraftDir, entry) {
  const path$1 = path.join(minecraftDir, SERVERS_DAT);
  let existing = null;
  try {
    existing = await readFile(path$1);
  } catch (err) {
    if (err.code !== "ENOENT") {
      return {
        ok: false,
        code: "SERVERS_DAT_UNREADABLE",
        message: `Could not read ${path$1}: ${err.message}`,
      };
    }
  }
  let root;
  if (existing === null || existing.length === 0) {
    root = { name: "", tag: { type: TAG.Compound, value: [] } };
  } else {
    try {
      root = readNbt(existing);
    } catch (err) {
      return {
        ok: false,
        code: "SERVERS_DAT_UNREADABLE",
        message: `${path$1} is not valid NBT: ${err.message}`,
      };
    }
  }
  const wanted = normalizeIp(entry.ip);
  if (listServerEntries(root).some((e) => normalizeIp(e.ip) === wanted)) {
    return { ok: true, data: { added: false, path: path$1 } };
  }
  const index = root.tag.value.findIndex(([name]) => name === "servers");
  const current = index === -1 ? undefined : root.tag.value[index][1];
  if (current && current.type !== TAG.List) {
    return { ok: false, code: "SERVERS_DAT_UNREADABLE", message: `${path$1} has a "servers" tag that is not a list` };
  }
  if (current && current.value.length > 0 && current.elementType !== TAG.Compound) {
    return { ok: false, code: "SERVERS_DAT_UNREADABLE", message: `${path$1} "servers" is not a list of compounds` };
  }
  const servers = {
    type: TAG.List,
    elementType: TAG.Compound,
    value: [...(current?.value ?? []), newEntry(entry)],
  };
  const children = [...root.tag.value];
  if (index === -1) children.push(["servers", servers]);
  else children[index] = ["servers", servers];
  const updated = writeNbt({ name: root.name, tag: { type: TAG.Compound, value: children } });
  const backup = path.join(minecraftDir, SERVERS_DAT_BACKUP);
  const temp = `${path$1}.hms-tmp`;
  try {
    await mkdir(minecraftDir, { recursive: true });
    if (existing !== null) {
      await copyFile(path$1, backup, fs.constants.COPYFILE_EXCL).catch((err) => {
        if (err.code !== "EEXIST") throw err;
      });
    }
    await writeFile(temp, updated);
    await rename(temp, path$1);
  } catch (err) {
    await rm(temp, { force: true }).catch(() => undefined);
    return {
      ok: false,
      code: "SERVERS_DAT_WRITE_FAILED",
      message: `Could not write ${path$1}: ${err.message}`,
    };
  }
  return { ok: true, data: { added: true, path: path$1 } };
}
