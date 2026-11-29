import { Socket } from "node:net";

const PACKET_TYPE_AUTH = 3;
const PACKET_TYPE_EXEC = 2;
const PACKET_TYPE_RESPONSE = 0;
const MIN_PACKET_LENGTH = 10;
const MAX_PACKET_LENGTH = 1024 * 1024;
const DEFAULT_CONNECT_TIMEOUT_MS = 5000;
const DEFAULT_COMMAND_TIMEOUT_MS = 10000;
class RconError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = "RconError";
  }
}
function encodeRconPacket(id, type, body) {
  const bodyBytes = Buffer.from(body, "utf8");
  const buf = Buffer.alloc(4 + MIN_PACKET_LENGTH + bodyBytes.length);
  buf.writeInt32LE(MIN_PACKET_LENGTH + bodyBytes.length, 0);
  buf.writeInt32LE(id, 4);
  buf.writeInt32LE(type, 8);
  bodyBytes.copy(buf, 12);
  return buf;
}
function decodeRconPackets(buf) {
  const packets = [];
  let offset = 0;
  while (buf.length - offset >= 4) {
    const length = buf.readInt32LE(offset);
    if (length < MIN_PACKET_LENGTH || length > MAX_PACKET_LENGTH) {
      throw new RconError("RCON_PROTOCOL", `Invalid RCON packet length ${length}`);
    }
    if (buf.length - offset < 4 + length) break;
    const id = buf.readInt32LE(offset + 4);
    const type = buf.readInt32LE(offset + 8);
    const body = buf.toString("utf8", offset + 12, offset + 4 + length - 2);
    packets.push({ id, type, body });
    offset += 4 + length;
  }
  return { packets, rest: buf.subarray(offset) };
}

export class RconClient {
  socket = null;
  buffer = Buffer.alloc(0);
  waiter = null;
  nextId = 1;
  queue = Promise.resolve();
  credentials = null;
  closedByUser = false;
  /** True while an authenticated socket is open. */
  get connected() {
    return this.socket !== null && !this.socket.destroyed;
  }
  /**
   * Open the connection and authenticate. Rejects with RCON_CONNECT_FAILED, RCON_AUTH_FAILED or
   * RCON_TIMEOUT. On success the credentials are kept for auto-reconnect.
   */
  async connect(host, port, password, options = {}) {
    this.closedByUser = false;
    this.teardown(new RconError("RCON_CLOSED", "Reconnecting"));
    await this.open(host, port, password, options.timeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS);
    this.credentials = { host, port, password, options };
  }
  /**
   * Run one console command and resolve with its full reply (multi-packet replies concatenated).
   * Commands are serialized: the next one is written only after this one's reply is complete.
   */
  send(command) {
    const run = () => this.execute(command);
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }
  /** Close the connection and fail anything in flight. Later `send`s reject until `connect` is called again. */
  close() {
    this.closedByUser = true;
    this.credentials = null;
    this.teardown(new RconError("RCON_CLOSED", "RCON client closed"));
  }
  async execute(command) {
    if (!this.connected) {
      if (this.closedByUser || !this.credentials) {
        throw new RconError("RCON_CLOSED", "RCON client is not connected");
      }
      const { host, port, password, options } = this.credentials;
      await this.open(host, port, password, options.timeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS);
    }
    const socket = this.socket;
    if (!socket) throw new RconError("RCON_CLOSED", "RCON client is not connected");
    const commandId = this.allocateId();
    const sentinelId = this.allocateId();
    const timeoutMs = this.credentials?.options.commandTimeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS;
    const parts = [];
    const reply = new Promise((resolve, reject) => {
      this.waiter = {
        onPacket: (packet) => {
          if (packet.id === commandId) {
            if (parts.length === 0 && !socket.destroyed) {
              socket.write(encodeRconPacket(sentinelId, PACKET_TYPE_RESPONSE, ""));
            }
            parts.push(packet.body);
            return false;
          }
          if (packet.id === sentinelId) {
            resolve(parts.join(""));
            return true;
          }
          return false;
        },
        reject,
      };
    });
    socket.write(encodeRconPacket(commandId, PACKET_TYPE_EXEC, command));
    return this.withTimeout(reply, timeoutMs, `RCON command timed out after ${timeoutMs} ms`);
  }
  open(host, port, password, timeoutMs) {
    return new Promise((resolve, reject) => {
      const socket = new Socket();
      let settled = false;
      const fail = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.teardown(err);
        socket.destroy();
        reject(err);
      };
      const timer = setTimeout(
        () => fail(new RconError("RCON_TIMEOUT", `RCON connect to ${host}:${port} timed out after ${timeoutMs} ms`)),
        timeoutMs,
      );
      this.socket = socket;
      this.buffer = Buffer.alloc(0);
      socket.setNoDelay(true);
      socket.on("data", (chunk) => this.onData(socket, chunk));
      socket.on("close", () => {
        if (this.socket !== socket) return;
        fail(new RconError("RCON_CLOSED", "RCON connection closed"));
        this.teardown(new RconError("RCON_CLOSED", "RCON connection closed"));
      });
      socket.on("error", (err) => {
        if (this.socket !== socket) return;
        const code = err.code;
        if (!settled)
          fail(new RconError("RCON_CONNECT_FAILED", `RCON connect to ${host}:${port} failed: ${code ?? err.message}`));
        else this.teardown(new RconError("RCON_CLOSED", `RCON connection error: ${code ?? err.message}`));
      });
      const authId = this.allocateId();
      this.waiter = {
        onPacket: (packet) => {
          if (packet.type !== PACKET_TYPE_EXEC) return false;
          if (packet.id === -1 || packet.id !== authId) {
            fail(new RconError("RCON_AUTH_FAILED", "RCON password was rejected"));
            return true;
          }
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
          return true;
        },
        reject: fail,
      };
      socket.connect(port, host, () => {
        socket.write(encodeRconPacket(authId, PACKET_TYPE_AUTH, password));
      });
    });
  }
  onData(socket, chunk) {
    if (this.socket !== socket) return;
    this.buffer = this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);
    let packets;
    try {
      const decoded = decodeRconPackets(this.buffer);
      packets = decoded.packets;
      this.buffer = decoded.rest;
    } catch (err) {
      this.teardown(err);
      return;
    }
    for (const packet of packets) {
      const waiter = this.waiter;
      if (waiter?.onPacket(packet) && this.waiter === waiter) this.waiter = null;
    }
  }
  async withTimeout(promise, timeoutMs, message) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new RconError("RCON_TIMEOUT", message);
        this.teardown(err);
        reject(err);
      }, timeoutMs);
    });
    try {
      return await Promise.race([promise, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
  /** Destroy the socket (if any) and reject whoever is waiting on it. */
  teardown(err) {
    const waiter = this.waiter;
    this.waiter = null;
    const socket = this.socket;
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    socket?.destroy();
    waiter?.reject(err);
  }
  allocateId() {
    const id = this.nextId;
    this.nextId = this.nextId >= 2147483647 ? 1 : this.nextId + 1;
    return id;
  }
}
