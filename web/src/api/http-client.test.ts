import { describe, expect, it } from "vitest";
import { detailText } from "./http-client";

describe("detailText", () => {
  it("reads FastAPI errors", () => {
    expect(detailText("Add your Tinker key first.")).toBe("Add your Tinker key first.");
    expect(detailText([{ msg: "Value error, Tinker keys start with tml-." }])).toBe(
      "Tinker keys start with tml-.",
    );
    expect(detailText({})).toBeNull();
  });
});
