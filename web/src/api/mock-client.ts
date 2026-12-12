import { freeformReplies } from "@/mock/data";
import type { BlendEvent, BlendPhase, BlendPlan, SmoothieClient } from "./types";

const EPOCHS = 3;
const BATCH_SIZE = 32;
const LORA_RANK = 32;
/** Roughly what a Tinker step takes for this model and batch size. */
const SECONDS_PER_STEP = 8.2;
/** Upload and tokenize time before step 1, in real seconds. */
const PACKING_SECONDS = 45;
/** Time to save the trained weights, in real seconds. */
const POURING_SECONDS = 30;

/** The mock squeezes a ~25 minute run into this many milliseconds. */
const DEMO_RUN_MS = 40_000;

const messages: Record<Exclude<BlendPhase, "training" | "done">, string[]> & {
  training: string[][];
} = {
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

export function planBlend(pairs: number): BlendPlan {
  return {
    pairs,
    epochs: EPOCHS,
    batchSize: BATCH_SIZE,
    loraRank: LORA_RANK,
    totalSteps: Math.max(1, Math.ceil((pairs * EPOCHS) / BATCH_SIZE)),
    secondsPerStep: SECONDS_PER_STEP,
  };
}

/** Real seconds the whole run should take, start to finish. */
export function planSeconds(plan: BlendPlan): number {
  return PACKING_SECONDS + plan.totalSteps * plan.secondsPerStep + POURING_SECONDS;
}

export const mockClient: SmoothieClient = {
  planBlend,

  startBlend(plan, onEvent) {
    const { totalSteps, epochs } = plan;
    const realTotal = planSeconds(plan);
    const msPerRealSecond = DEMO_RUN_MS / realTotal;
    const packingTicks = 6;
    const pouringTicks = 4;
    const timers: ReturnType<typeof setTimeout>[] = [];

    let elapsed = 0;
    const emit = (delayReal: number, event: () => BlendEvent) => {
      elapsed += delayReal;
      timers.push(setTimeout(() => onEvent(event()), elapsed * msPerRealSecond));
    };

    for (let i = 0; i < packingTicks; i++) {
      emit(PACKING_SECONDS / packingTicks, () => ({
        phase: "packing",
        step: 0,
        totalSteps,
        epoch: 1,
        epochs,
        loss: null,
        etaSeconds: realTotal - (PACKING_SECONDS * (i + 1)) / packingTicks,
        message: messages.packing[i < packingTicks / 2 ? 0 : 1] ?? "",
      }));
    }

    const stepsPerEpoch = Math.ceil(totalSteps / epochs);
    for (let step = 1; step <= totalSteps; step++) {
      // Steps vary a little, like real ones do.
      const jitter = 1 + 0.12 * Math.sin(step * 1.7);
      emit(plan.secondsPerStep * jitter, () => {
        const epoch = Math.min(epochs, Math.ceil(step / stepsPerEpoch));
        const inEpoch = step - (epoch - 1) * stepsPerEpoch;
        const pool = messages.training[epoch - 1] ?? [];
        return {
          phase: "training",
          step,
          totalSteps,
          epoch,
          epochs,
          loss: lossAt(step, totalSteps, epoch),
          etaSeconds: (totalSteps - step) * plan.secondsPerStep + POURING_SECONDS,
          message: pool[inEpoch / stepsPerEpoch < 0.5 ? 0 : 1] ?? "",
        };
      });
    }

    for (let i = 0; i < pouringTicks; i++) {
      emit(POURING_SECONDS / pouringTicks, () => ({
        phase: "pouring",
        step: totalSteps,
        totalSteps,
        epoch: epochs,
        epochs,
        loss: lossAt(totalSteps, totalSteps, epochs),
        etaSeconds: POURING_SECONDS - (POURING_SECONDS * (i + 1)) / pouringTicks,
        message: messages.pouring[0] ?? "",
      }));
    }

    emit(0.5, () => ({
      phase: "done",
      step: totalSteps,
      totalSteps,
      epoch: epochs,
      epochs,
      loss: lossAt(totalSteps, totalSteps, epochs),
      etaSeconds: 0,
      message: "Ready",
    }));

    return {
      cancel: () => {
        for (const t of timers) clearTimeout(t);
      },
    };
  },

  async reply(model, _prompt, starter) {
    await new Promise((r) => setTimeout(r, 350 + Math.random() * 650));
    return starter ? starter.replies[model] : freeformReplies[model];
  },
};
