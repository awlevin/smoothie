import type { Layer } from "@/glass/color";
import { useIngredientCounts, useStore } from "@/state/store";

export const ingredientColors = {
  chats: "#e8336f",
  posts: "#ffb21a",
  sites: "#7bb534",
} as const;

export interface GlassState {
  layers: Layer[];
  fill: number;
  blend: number;
  swirl: boolean;
  totalPairs: number;
}

/** Pairs at which the glass looks properly full. */
const FULL_AT = 3500;

export function useGlass(): GlassState {
  const counts = useIngredientCounts();
  const blend = useStore((s) => s.blend);
  const totalPairs = counts.chats + counts.posts + counts.sites;
  const layers: Layer[] = [
    { color: ingredientColors.chats, amount: counts.chats },
    { color: ingredientColors.posts, amount: counts.posts },
    { color: ingredientColors.sites, amount: counts.sites },
  ];
  const fill = totalPairs === 0 ? 0 : 0.18 + 0.72 * Math.min(1, totalPairs / FULL_AT);

  let mixAmount = 0;
  if (blend.status === "done") mixAmount = 1;
  else if (blend.status === "running" && blend.event) {
    const { step, totalSteps, phase } = blend.event;
    mixAmount = phase === "packing" ? 0 : Math.min(1, (step / totalSteps) * 1.15);
  }

  return {
    layers,
    fill,
    blend: mixAmount,
    swirl: blend.status === "running",
    totalPairs,
  };
}
