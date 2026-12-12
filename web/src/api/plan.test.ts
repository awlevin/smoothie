import { describe, expect, it } from "vitest";
import { planBlend } from "./plan";

describe("planBlend", () => {
  it("matches the engine: ceil(pairs / 16) steps per epoch, 3 epochs", () => {
    expect(planBlend(40).totalSteps).toBe(9);
    expect(planBlend(19).totalSteps).toBe(6);
    expect(planBlend(0).totalSteps).toBe(3);
  });
});
