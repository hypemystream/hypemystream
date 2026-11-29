import { describe, expect, it } from "vitest";
import { normalizeStoreGameName } from "./store-names";

describe("normalizeStoreGameName", () => {
  it("lowercases and strips spacing", () => {
    expect(normalizeStoreGameName("Egging On")).toBe("eggingon");
    expect(normalizeStoreGameName("egging on")).toBe("eggingon");
    expect(normalizeStoreGameName("EggingOn")).toBe("eggingon");
  });

  it("strips punctuation and symbols", () => {
    expect(normalizeStoreGameName("Sniper: Elite 4")).toBe("sniperelite4");
    expect(normalizeStoreGameName("Tuk-Tuk: Race!")).toBe("tuktukrace");
  });

  it("strips the ™ mark without decomposing it to letters", () => {
    expect(normalizeStoreGameName("Egging On™")).toBe("eggingon");
    expect(normalizeStoreGameName("Egging On™")).toBe(normalizeStoreGameName("Egging On"));
    expect(normalizeStoreGameName("Tuk Tuk Race™")).toBe("tuktukrace");
  });

  it("folds accents", () => {
    expect(normalizeStoreGameName("Pokémon")).toBe(normalizeStoreGameName("Pokemon"));
  });
});
