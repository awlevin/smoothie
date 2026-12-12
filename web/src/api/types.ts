/**
 * The contract between the UI and the local engine.
 * `httpClient` talks to the engine; `mockClient` stands in with invented data.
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
  /** Pairs it would train on. */
  pairs: number;
  /** ISO date of the latest message. */
  lastActive: string;
  /** The other person's number or email, in a 1:1 chat. */
  handle?: string;
  /** One of the chats you've written in most this year. Checked to start. */
  suggested?: boolean;
}

export interface BaseInfo {
  pairs: number;
  writers: number;
  label: string;
  credit: string;
  license: string;
  url: string;
}

export interface EngineStatus {
  messagesOk: boolean;
  messagesError: string | null;
  tinkerKey: boolean;
  /** "env" means the shell or engine/.env. */
  tinkerKeyFrom: "env" | "keychain" | null;
  blendReady: boolean;
  running: boolean;
}

/** What the user picked on the Ingredients screen. */
export interface Picks {
  chatIds: string[];
  useBase: boolean;
  removed: string[];
  postIds: string[];
  siteIds: string[];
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
  sourceLabel: string;
  /** Kept out of training, for the taste test. */
  heldOut?: boolean;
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
  heldOut?: boolean;
}

export type Pair = ChatPair | BriefPair;

export type CompareModelId = "smoothie" | "base" | "claude" | "gpt";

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
  /** The thread before `prompt`, oldest first, when there is one. */
  context?: Message[];
  /** What the user really wrote. Shown in the fourth column. */
  actual: string;
  /** Canned answers, mock only. */
  replies?: Partial<Record<CompareModelId, string>>;
}

export type BlendPhase = "packing" | "training" | "pouring" | "done" | "failed" | "stopped";

export interface BlendEvent {
  phase: BlendPhase;
  step: number;
  totalSteps: number;
  epoch: number;
  epochs: number;
  loss: number | null;
  /** Seconds left, from measured step times. Null until the first step. */
  etaSeconds: number | null;
  message: string;
  error?: string | null;
}

export interface BlendPlan {
  pairs: number;
  epochs: number;
  batchSize: number;
  loraRank: number;
  totalSteps: number;
  secondsPerStep: number;
}

export interface BlendHandle {
  cancel: () => void;
}

export interface SmoothieClient {
  /** True when this talks to the real engine. */
  live: boolean;
  /** Ingredient kinds this client can read today. */
  ingredients: IngredientKind[];
  /** The columns on the Pour screen. The Smoothie comes first. */
  compareModels: CompareModel[];
  status(): Promise<EngineStatus>;
  base(): Promise<BaseInfo>;
  chats(): Promise<Chat[]>;
  /** Every pair the picks give, held-out ones included. */
  pairs(picks: Picks): Promise<Pair[]>;
  /** Held-out moments from the user's own writing. */
  starters(picks: Picks): Promise<Starter[]>;
  saveTinkerKey(key: string): Promise<void>;
  /** Resolves once the blend has started; events then arrive on `onEvent`. */
  startBlend(
    picks: Picks,
    plan: BlendPlan,
    onEvent: (event: BlendEvent) => void,
  ): Promise<BlendHandle>;
  reply(model: CompareModelId, prompt: string, starter?: Starter): Promise<string>;
}
