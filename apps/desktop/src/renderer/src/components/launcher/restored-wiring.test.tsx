import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { platformLabel } from "../../data/live";
import { withSlots } from "./overlays/parts";
import { QsIcon } from "./settings/icons";
import { SupportHead } from "./support/SupportParts";
import { Stepper } from "./tts/TtsParts";
import { formatSeconds } from "./tts/ttsRules";

describe("restored renderer wiring", () => {
  it("TTS pause stepper shows seconds for a value stored in ms, and commits seconds", () => {
    const onCommit = vi.fn();
    render(
      <Stepper
        value={1000}
        display={formatSeconds}
        onCommit={onCommit}
        step={0.5}
        min={0}
        decimal
        unit="sec"
        label="Playback delay (seconds)"
        lessLabel="Shorter pause (0.5 s)"
        moreLabel="Longer pause (0.5 s)"
      />,
    );
    expect(screen.getByRole("textbox", { name: "Playback delay (seconds)" })).toHaveValue("1");
    fireEvent.click(screen.getByRole("button", { name: "Longer pause (0.5 s)" }));
    expect(onCommit).toHaveBeenCalledWith(1.5);
  });

  it("overlay summaries fill {slots} from the plain translated text", () => {
    render(<p>{withSlots("{left} more likes to {goal}", { left: <b>380</b>, goal: "1K" })}</p>);
    expect(screen.getByText(/more likes to/)).toHaveTextContent("380 more likes to 1K");
    render(<p>{withSlots("{name} leads with {n} coins", { name: <b>NovaFox</b>, n: <b>1K</b> })}</p>);
    expect(screen.getByText(/leads with/)).toHaveTextContent("NovaFox leads with 1K coins");
  });

  it("names the live platform, not the operating system", () => {
    expect(platformLabel("tiktok")).toBe("TikTok");
  });

  it("settings icons draw the group header glyphs", () => {
    for (const name of ["chat", "pc", "waves", "speaker"]) {
      const { container } = render(<QsIcon name={name} />);
      expect(container.querySelector("path")?.getAttribute("d")).toBeTruthy();
    }
  });

  it("support header does not promise private messages in the self-hosted version", () => {
    render(<SupportHead selfHosted />);
    expect(screen.queryByText(/message the team privately/)).toBeNull();
    expect(screen.getByText(/report an issue on GitHub/)).toBeInTheDocument();
  });
});
