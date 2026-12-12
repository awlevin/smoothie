import type { BlendPlan } from "./types";

/**
 * The engine's recipe (Jacob Posel's stage 1). Kept here too so the UI can show
 * step counts and times without a round trip. The engine has the final word.
 */
export const EPOCHS = 3;
export const BATCH_SIZE = 16;
export const LORA_RANK = 32;
/** A rough Tinker step time for this model and batch. The run reports real ones. */
export const SECONDS_PER_STEP = 8;
/** Tokenizing and starting the run, before step 1. */
export const PACKING_SECONDS = 45;
/** Saving the trained weights. */
export const POURING_SECONDS = 30;

/**
 * Most of your own pairs one blend trains on: the newest ones, spread evenly across
 * the chats you pick. Keep in step with `CHAT_PAIR_BUDGET` in engine/src/smoothie/recipe.py.
 */
export const CHAT_PAIR_BUDGET = 1200;

export function planBlend(pairs: number): BlendPlan {
  return {
    pairs,
    epochs: EPOCHS,
    batchSize: BATCH_SIZE,
    loraRank: LORA_RANK,
    totalSteps: Math.max(1, Math.ceil(pairs / BATCH_SIZE)) * EPOCHS,
    secondsPerStep: SECONDS_PER_STEP,
  };
}

/** Real seconds the whole run should take, start to finish. */
export function planSeconds(plan: BlendPlan): number {
  return PACKING_SECONDS + plan.totalSteps * plan.secondsPerStep + POURING_SECONDS;
}
