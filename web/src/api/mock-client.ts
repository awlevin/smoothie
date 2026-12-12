import {
  base,
  chats,
  compareModels,
  freeformReplies,
  longformPairs,
  pairs as mockPairs,
  posts,
  sites,
  starters,
} from "@/mock/data";
import { PACKING_SECONDS, POURING_SECONDS, planSeconds } from "./plan";
import type { BlendEvent, BlendPhase, BlendPlan, Picks, SmoothieClient } from "./types";

/** The mock squeezes a ~25 minute run into this many milliseconds. */
const DEMO_RUN_MS = 40_000;

const messages: Record<"packing" | "pouring", string[]> & { training: string[][] } = {
  packing: ["Packing your ingredients", "Sending your pairs to Tinker"],
  training: [
    ["First pass. Learning the words you reach for", "Noticing how you start a reply"],
    ["Second pass. Picking up your rhythm", "Learning when you keep it short"],
    ["Last pass. Smoothing out the lumps", "Letting go of habits that aren't yours"],
  ],
  pouring: ["Pouring it into a glass"],
};

function lossAt(step: number, total: number, epoch: number): number {
  const base = 1.35 + 1.6 * Math.exp(-step / (total * 0.16)) - 0.05 * (epoch - 1);
  const noise = (Math.sin(step * 12.9898) * 43758.5453) % 1;
  return Math.max(0.9, base + noise * 0.06);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Long-form pair counts for the mock's invented posts and sites. */
export function mockLongformPairs(picks: Picks): { posts: number; sites: number } {
  return {
    posts: posts
      .filter((p) => picks.postIds.includes(p.id))
      .reduce((n, p) => n + longformPairs(p.words), 0),
    sites: sites
      .filter((s) => picks.siteIds.includes(s.id) && s.status === "ready")
      .reduce((n, s) => n + longformPairs(s.words), 0),
  };
}

function runDemo(plan: BlendPlan, onEvent: (event: BlendEvent) => void): () => void {
  const { totalSteps, epochs } = plan;
  const realTotal = planSeconds(plan);
  const msPerRealSecond = DEMO_RUN_MS / realTotal;
  const timers: ReturnType<typeof setTimeout>[] = [];
  let elapsed = 0;
  const emit = (delayReal: number, event: () => BlendEvent) => {
    elapsed += delayReal;
    timers.push(setTimeout(() => onEvent(event()), elapsed * msPerRealSecond));
  };
  const at = (phase: BlendPhase, step: number, epoch: number, eta: number, message: string) => ({
    phase,
    step,
    totalSteps,
    epoch,
    epochs,
    loss: step > 0 ? lossAt(step, totalSteps, epoch) : null,
    etaSeconds: eta,
    message,
  });

  const packingTicks = 6;
  for (let i = 0; i < packingTicks; i++) {
    const msg = messages.packing[i < packingTicks / 2 ? 0 : 1] ?? "";
    emit(PACKING_SECONDS / packingTicks, () =>
      at("packing", 0, 1, realTotal - (PACKING_SECONDS * (i + 1)) / packingTicks, msg),
    );
  }
  const stepsPerEpoch = Math.ceil(totalSteps / epochs);
  for (let step = 1; step <= totalSteps; step++) {
    // Steps vary a little, like real ones do.
    const jitter = 1 + 0.12 * Math.sin(step * 1.7);
    emit(plan.secondsPerStep * jitter, () => {
      const epoch = Math.min(epochs, Math.ceil(step / stepsPerEpoch));
      const inEpoch = step - (epoch - 1) * stepsPerEpoch;
      const pool = messages.training[epoch - 1] ?? [];
      const eta = (totalSteps - step) * plan.secondsPerStep + POURING_SECONDS;
      return at("training", step, epoch, eta, pool[inEpoch / stepsPerEpoch < 0.5 ? 0 : 1] ?? "");
    });
  }
  const pouringTicks = 4;
  for (let i = 0; i < pouringTicks; i++) {
    const eta = POURING_SECONDS - (POURING_SECONDS * (i + 1)) / pouringTicks;
    emit(POURING_SECONDS / pouringTicks, () =>
      at("pouring", totalSteps, epochs, eta, messages.pouring[0] ?? ""),
    );
  }
  emit(0.5, () => at("done", totalSteps, epochs, 0, "Ready"));
  return () => {
    for (const t of timers) clearTimeout(t);
  };
}

export const mockClient: SmoothieClient = {
  live: false,
  ingredients: ["chats", "posts", "sites"],
  compareModels,

  async status() {
    return {
      messagesOk: true,
      messagesError: null,
      tinkerKey: false,
      tinkerKeyFrom: null,
      blendReady: false,
      running: false,
    };
  },
  async base() {
    return base;
  },
  async chats() {
    return chats;
  },
  async pairs(picks) {
    return mockPairs.filter((p) => {
      if (p.kind === "chat") return picks.chatIds.includes(p.chatId);
      if (p.ingredient === "base") return picks.useBase;
      if (p.ingredient === "posts")
        return posts.some(
          (post) => post.title === p.sourceLabel && picks.postIds.includes(post.id),
        );
      return sites.some((s) => s.url === p.sourceLabel && picks.siteIds.includes(s.id));
    });
  },
  async starters() {
    return starters;
  },
  async saveTinkerKey() {},
  async startBlend(_picks, plan, onEvent) {
    return { cancel: runDemo(plan, onEvent) };
  },
  async reply(model, _prompt, starter) {
    await wait(350 + Math.random() * 650);
    return (starter ? starter.replies?.[model] : freeformReplies[model]) ?? "";
  },
};
