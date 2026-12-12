import { describe, expect, it } from "vitest";
import { formatDuration, formatEta, formatLastActive } from "./format";

describe("formatEta", () => {
  it("says under a minute for short waits", () => {
    expect(formatEta(42)).toBe("Under a minute left");
  });
  it("rounds to whole minutes", () => {
    expect(formatEta(24 * 60 + 20)).toBe("About 24 min left");
  });
  it("shows hours and minutes", () => {
    expect(formatEta(95 * 60)).toBe("About 1 hr 35 min left");
    expect(formatEta(120 * 60)).toBe("About 2 hr left");
  });
});

describe("formatDuration", () => {
  it("never says zero minutes", () => {
    expect(formatDuration(5)).toBe("about 1 minute");
    expect(formatDuration(25 * 60)).toBe("about 25 minutes");
  });
  it("rounds hours to the half", () => {
    expect(formatDuration(100 * 60)).toBe("about 1.5 hours");
    expect(formatDuration(60 * 60)).toBe("about 1 hour");
  });
});

describe("formatLastActive", () => {
  const now = new Date(2026, 11, 12, 15, 0);
  it("talks like Messages", () => {
    expect(formatLastActive(new Date(2026, 11, 12, 9).toISOString(), now)).toBe("Today");
    expect(formatLastActive(new Date(2026, 11, 11, 23).toISOString(), now)).toBe("Yesterday");
    expect(formatLastActive(new Date(2026, 11, 7).toISOString(), now)).toBe("Mon");
    expect(formatLastActive(new Date(2026, 11, 2).toISOString(), now)).toBe("Dec 2");
    expect(formatLastActive("nope", now)).toBe("");
  });
});
