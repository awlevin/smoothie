import type { Starter } from "./types";

function promptText(s: Starter): string {
  return ("brief" in s.prompt ? s.prompt.brief : s.prompt.text).trim().toLowerCase();
}

/**
 * Up to `n` starters with no repeated prompts, taking turns across sources so
 * one busy chat doesn't fill the row. Newest first within each source.
 */
export function pickStarters(all: Starter[], n: number): Starter[] {
  const bySource = new Map<string, Starter[]>();
  for (const s of [...all].reverse()) {
    const list = bySource.get(s.sourceLabel) ?? [];
    list.push(s);
    bySource.set(s.sourceLabel, list);
  }
  const queues = [...bySource.values()];
  const seen = new Set<string>();
  const out: Starter[] = [];
  while (out.length < n && queues.some((q) => q.length > 0)) {
    for (const q of queues) {
      while (q.length > 0) {
        const next = q.shift() as Starter;
        const key = promptText(next);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(next);
        break;
      }
      if (out.length === n) break;
    }
  }
  return out;
}
