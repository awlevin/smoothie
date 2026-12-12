/**
 * The contract between the UI and the local engine.
 * Today `mockClient` implements it. Later an HTTP client generated from the
 * engine's OpenAPI schema will.
 */

export type IngredientKind = "chats" | "posts" | "sites";

/** Everything a pair can come from: your ingredients plus the human-writing base. */
export type PairSource = IngredientKind | "base";

export interface Chat {
  id: string;
  name: string;
  /** Other people in the thread. 1 for a 1:1 chat. */
  others: number;
  youSent: number;
  lastActive: string;
}

export interface PostSource {
  id: string;
  title: string;
  kind: "feed" | "file";
  detail: string;
  pieces: number;
  words: number;
}

export type SiteStatus = "fetching" | "ready" | "blocked";

export interface SiteSource {
  id: string;
  url: string;
  status: SiteStatus;
  pages: number;
  words: number;
}

export interface Message {
  from: string;
  text: string;
}

export interface ChatPair {
  id: string;
  kind: "chat";
  chatId: string;
  context: Message[];
  reply: string;
}

export interface BriefPair {
  id: string;
  kind: "brief";
  ingredient: "posts" | "sites" | "base";
  sourceLabel: string;
  brief: string;
  text: string;
}

export type Pair = ChatPair | BriefPair;

export type CompareModelId = "smoothie" | "claude" | "gpt";

export interface CompareModel {
  id: CompareModelId;
  name: string;
  detail: string;
  /** Which API key the column needs. The Smoothie runs on the Tinker key. */
  keyProvider: "tinker" | "anthropic" | "openai";
}

export interface Starter {
  id: string;
  ingredient: IngredientKind;
  /** Where this held-out example came from, in plain words. */
  sourceLabel: string;
  prompt: Message | { brief: string };
  /** What the user really wrote. Shown in the fourth column. */
  actual: string;
  replies: Record<CompareModelId, string>;
}

export type BlendPhase = "packing" | "training" | "pouring" | "done";

export interface BlendEvent {
  phase: BlendPhase;
  step: number;
  totalSteps: number;
  epoch: number;
  epochs: number;
  loss: number | null;
  /** Seconds left, from measured step times. */
  etaSeconds: number;
  message: string;
}

export interface BlendPlan {
  pairs: number;
  epochs: number;
  batchSize: number;
  loraRank: number;
  totalSteps: number;
  secondsPerStep: number;
}

export interface SmoothieClient {
  planBlend(pairs: number): BlendPlan;
  startBlend(plan: BlendPlan, onEvent: (event: BlendEvent) => void): { cancel: () => void };
  reply(model: CompareModelId, prompt: string, starter?: Starter): Promise<string>;
}
