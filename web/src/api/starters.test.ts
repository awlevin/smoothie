import { describe, expect, it } from "vitest";
import { pickStarters } from "./starters";
import type { Starter } from "./types";

const s = (id: string, source: string, text: string): Starter => ({
  id,
  ingredient: "chats",
  sourceLabel: source,
  prompt: { from: "Person 1", text },
  actual: "x",
});

describe("pickStarters", () => {
  it("drops repeats and takes turns across chats", () => {
    const all = [
      s("1", "A", "hi"),
      s("2", "A", "hey"),
      s("3", "A", "hi"),
      s("4", "B", "yo"),
      s("5", "C", "sup"),
    ];
    expect(pickStarters(all, 3).map((x) => x.id)).toEqual(["5", "4", "3"]);
    expect(pickStarters(all, 9).map((x) => x.id)).toEqual(["5", "4", "3", "2"]);
  });
});
