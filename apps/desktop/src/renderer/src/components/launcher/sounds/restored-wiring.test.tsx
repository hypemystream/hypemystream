import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TriggerPicker } from "./EditorParts";
import { pictureName, scareDraftOf, shownPictureName, soundDraftOf } from "./model";
import { SoundboardPanel } from "./SoundboardPanel";

const LIKES = {
  id: "m-likes",
  trigger: "like",
  likesRequired: 50,
  giftId: null,
  audioUploadId: "a1",
  volume: 0.6,
  enabled: true,
  locked: false,
};

function renderSoundboard(mappings = [LIKES]) {
  return render(
    <SoundboardPanel
      data={{
        platform: "tiktok",
        paymentsEnabled: false,
        sounds: [{ id: "a1", originalName: "drum-roll.wav", url: "", sizeBytes: 1000 }],
        soundboard: { mappings, enabled: true, cap: null, segments: [] },
      }}
      giftMap={new Map()}
      player={{ playingId: null, play: vi.fn(), stop: vi.fn() }}
      onAdd={vi.fn()}
      onGiftSizes={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggle={vi.fn()}
      onEnabled={vi.fn()}
      onUpgrade={vi.fn()}
    />,
  );
}

describe("Sounds & Scares wiring", () => {
  it("shows the soundboard and row switches as on, with their aria text kept off screen", () => {
    renderSoundboard();
    const master = screen.getByRole("switch", { name: "Disable soundboard" });
    expect(master).toHaveAttribute("aria-checked", "true");
    expect(master).toHaveTextContent("");
    const row = screen.getByRole("switch", { name: "Disable Every 50 likes" });
    expect(row).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByText("Disable soundboard")).toBeNull();
  });

  it("draws an icon for a likes trigger", () => {
    const { container } = renderSoundboard();
    const icons = [...container.querySelectorAll("svg use, svg path")];
    expect(icons.length).toBeGreaterThan(0);
    // every SIcon in the list resolves to a drawn glyph (an unknown name renders an empty <svg>)
    for (const svg of container.querySelectorAll("svg")) {
      expect(svg.childElementCount).toBeGreaterThan(0);
    }
  });

  it("picks the trigger with chips, not a raw Trigger Type select", () => {
    render(<TriggerPicker value="gift" options={["gift", "follower", "share", "like", "chat_command"]} onChange={vi.fn()} />);
    expect(screen.queryByRole("combobox")).toBeNull();
    const group = screen.getByRole("group", { name: "What sets it off?" });
    expect(within(group).getByRole("radio", { name: "Gift" })).toBeChecked();
    expect(within(group).getByRole("radio", { name: "Follow" })).not.toBeChecked();
  });
});

describe("sounds model", () => {
  it("has no picture name for a self-hosted data: URL", () => {
    const url = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg/LAAAAAEIFTkSuQmCC";
    expect(pictureName(url)).toBeNull();
    expect(shownPictureName(url)).toBeNull();
  });

  it("keeps the file name of a hosted picture", () => {
    expect(pictureName("https://cdn.example.test/jumpscares/ghost%20face.png?v=2")).toBe("ghost face.png");
    expect(shownPictureName("https://cdn.example.test/jumpscares/123e4567-e89b-12d3-a456-426614174000.png")).toBeNull();
  });

  it("treats a mapping with no cooldownMs as no wait", () => {
    const base = { id: "m1", trigger: "gift", giftId: "5655", audioUploadId: "a1", volume: 0.8, enabled: true };
    expect(soundDraftOf(base).cooldownMs).toBe(0);
    expect(scareDraftOf({ ...base, mediaUrl: null, mediaType: "image", displayDurationMs: 2000, mediaSize: 80 }).cooldownMs).toBe(0);
    expect(soundDraftOf({ ...base, cooldownMs: 15000 }).cooldownMs).toBe(15000);
  });
});
