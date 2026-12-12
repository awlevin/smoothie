import { describe, expect, it } from "vitest";
import { blendColor, mix } from "./color";

describe("mix", () => {
  it("returns the ends at t=0 and t=1", () => {
    expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 1)).toBe("#ffffff");
  });
  it("mixes halfway", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});

describe("blendColor", () => {
  it("is cream when the glass is empty", () => {
    expect(blendColor([])).toBe("#fff6fa");
  });
  it("leans on the main ingredient", () => {
    const berryOnly = blendColor([{ color: "#e8336f", amount: 1 }]);
    const berryAndMango = blendColor([
      { color: "#e8336f", amount: 9 },
      { color: "#ffb21a", amount: 1 },
    ]);
    expect(berryOnly).not.toBe(berryAndMango);
    expect(berryAndMango.startsWith("#")).toBe(true);
  });
});
