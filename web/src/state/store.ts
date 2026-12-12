import { create } from "zustand";
import type {
  BlendEvent,
  CompareModelId,
  IngredientKind,
  PairSource,
  SiteSource,
  Starter,
} from "@/api/types";
import {
  base,
  chatPairs,
  chats,
  fetchedSite,
  initialSelectedChats,
  longformPairs,
  posts,
  sites,
} from "@/mock/data";

export const steps = ["ingredients", "blender", "blend", "pour"] as const;
export type Step = (typeof steps)[number];

export const stepLabels: Record<Step, string> = {
  ingredients: "Ingredients",
  blender: "Blender",
  blend: "Blend",
  pour: "Pour",
};

function stepFromHash(): Step {
  const h = window.location.hash.replace(/^#\/?/, "");
  return (steps as readonly string[]).includes(h) ? (h as Step) : "ingredients";
}

export interface Round {
  id: string;
  /** Set for held-out examples from the user's own data. */
  starter?: Starter;
  /** What was typed, for free-form rounds. */
  text: string;
  /** Column order for blind mode, fixed when the round is made. */
  blindOrder: CompareModelId[];
  guess?: CompareModelId;
}

function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

export type BlendState =
  | { status: "idle" }
  | { status: "running"; event: BlendEvent | null; losses: number[] }
  | { status: "done"; event: BlendEvent; losses: number[] };

interface State {
  step: Step;
  /** Furthest step reached. The rail lets you go back, not skip ahead. */
  reached: number;
  goTo: (step: Step) => void;

  ingredientTab: IngredientKind;
  setIngredientTab: (tab: IngredientKind) => void;

  useBase: boolean;
  setUseBase: (on: boolean) => void;
  selectedChats: Set<string>;
  toggleChat: (id: string, on: boolean) => void;
  selectedPosts: Set<string>;
  togglePost: (id: string, on: boolean) => void;
  sites: SiteSource[];
  addSite: (url: string) => void;
  removeSite: (id: string) => void;
  removedPairs: Set<string>;
  removePair: (id: string) => void;

  tinkerKey: string;
  setTinkerKey: (key: string) => void;

  blend: BlendState;
  setBlend: (blend: BlendState) => void;

  keys: { anthropic: boolean; openai: boolean };
  addKey: (provider: "anthropic" | "openai") => void;

  revealed: boolean;
  setRevealed: (revealed: boolean) => void;

  blind: boolean;
  setBlind: (blind: boolean) => void;
  rounds: Round[];
  ask: (input: { starter: Starter } | { text: string }) => void;
  guess: (roundId: string, model: CompareModelId) => void;
}

function toggled(set: Set<string>, id: string, on: boolean): Set<string> {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

let siteSeq = 100;

export const useStore = create<State>((set, get) => ({
  step: stepFromHash(),
  reached: steps.indexOf(stepFromHash()),
  goTo: (step) => {
    window.location.hash = `/${step}`;
  },

  ingredientTab: "chats",
  setIngredientTab: (ingredientTab) => set({ ingredientTab }),

  useBase: true,
  setUseBase: (useBase) => set({ useBase }),
  selectedChats: new Set(initialSelectedChats),
  toggleChat: (id, on) => set({ selectedChats: toggled(get().selectedChats, id, on) }),
  selectedPosts: new Set(posts.map((p) => p.id)),
  togglePost: (id, on) => set({ selectedPosts: toggled(get().selectedPosts, id, on) }),
  sites,
  addSite: (raw) => {
    const url = raw
      .trim()
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");
    if (!url) return;
    const id = `s${siteSeq++}`;
    set({ sites: [...get().sites, { id, url, status: "fetching", pages: 0, words: 0 }] });
    setTimeout(() => {
      set({
        sites: get().sites.map((s) =>
          s.id === id ? { ...s, status: "ready", ...fetchedSite } : s,
        ),
      });
    }, 1600);
  },
  removeSite: (id) => set({ sites: get().sites.filter((s) => s.id !== id) }),
  removedPairs: new Set(),
  removePair: (id) => set({ removedPairs: toggled(get().removedPairs, id, true) }),

  tinkerKey: "",
  setTinkerKey: (tinkerKey) => set({ tinkerKey }),

  blend: { status: "idle" },
  setBlend: (blend) => set({ blend }),

  keys: { anthropic: true, openai: false },
  addKey: (provider) => set({ keys: { ...get().keys, [provider]: true } }),

  revealed: false,
  setRevealed: (revealed) => set({ revealed }),

  blind: false,
  setBlind: (blind) => set({ blind }),
  rounds: [],
  ask: (input) => {
    const round: Round = {
      id: `r${Date.now()}`,
      starter: "starter" in input ? input.starter : undefined,
      text: "starter" in input ? "" : input.text,
      blindOrder: shuffled<CompareModelId>(["smoothie", "claude", "gpt"]),
    };
    set({ rounds: [...get().rounds, round] });
  },
  guess: (roundId, model) =>
    set({ rounds: get().rounds.map((r) => (r.id === roundId ? { ...r, guess: model } : r)) }),
}));

window.addEventListener("hashchange", () => {
  const step = stepFromHash();
  const { reached } = useStore.getState();
  useStore.setState({ step, reached: Math.max(reached, steps.indexOf(step)) });
  window.scrollTo({ top: 0 });
});

/** Pair counts per ingredient, from the current selection. */
export function useIngredientCounts(): Record<PairSource, number> {
  const useBase = useStore((s) => s.useBase);
  const selectedChats = useStore((s) => s.selectedChats);
  const selectedPosts = useStore((s) => s.selectedPosts);
  const siteList = useStore((s) => s.sites);
  return {
    base: useBase ? base.pairs : 0,
    chats: chats.filter((c) => selectedChats.has(c.id)).reduce((n, c) => n + chatPairs(c), 0),
    posts: posts
      .filter((p) => selectedPosts.has(p.id))
      .reduce((n, p) => n + longformPairs(p.words), 0),
    sites: siteList
      .filter((s) => s.status === "ready")
      .reduce((n, s) => n + longformPairs(s.words), 0),
  };
}

export function totalPairs(counts: Record<PairSource, number>): number {
  return counts.base + counts.chats + counts.posts + counts.sites;
}

/** Pairs from the user's own writing, without the base. */
export function yourPairs(counts: Record<PairSource, number>): number {
  return counts.chats + counts.posts + counts.sites;
}
