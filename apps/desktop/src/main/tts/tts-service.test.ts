import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ net: { fetch: vi.fn() }, app: { getPath: () => "/tmp" } }));
vi.mock("../log-collector", () => ({ log: vi.fn() }));
vi.mock("../telemetry/usage-reporter", () => ({ reportTtsGeneration: vi.fn() }));

const { generateTts, macSayArgs } = await import("./tts-service");

describe("local TTS on macOS", () => {
  it("never passes the chat text to say as an argument", () => {
    const args = macSayArgs("/tmp/out.wav", "/tmp/speech.txt", undefined);
    expect(args).toEqual(["-o", "/tmp/out.wav", "--data-format=LEI16@22050", "-f", "/tmp/speech.txt"]);
    expect(macSayArgs("/tmp/out.wav", "/tmp/speech.txt", "Samantha")).toContain("Samantha");
  });

  it.runIf(process.platform === "darwin")("speaks chat text that starts with '-' as words, not an option", async () => {
    const result = await generateTts("--output-file=/tmp/hms-tts-hijack.aiff -f/etc/hosts", "default");
    expect(result.ok).toBe(true);
    const { existsSync } = await import("node:fs");
    expect(existsSync("/tmp/hms-tts-hijack.aiff")).toBe(false);
  });
});
