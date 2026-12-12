import { createHttpClient, takeToken } from "./http-client";
import { mockClient } from "./mock-client";
import type { SmoothieClient } from "./types";

/**
 * Real engine when it opened us with a token, or when dev asks for it
 * (`pnpm dev:live`). Otherwise the clickable mock with invented data.
 */
function pick(): SmoothieClient {
  const token = takeToken();
  if (token) return createHttpClient(token);
  if (import.meta.env.VITE_SMOOTHIE_ENGINE === "1") return createHttpClient(null);
  return mockClient;
}

export const client: SmoothieClient = pick();
export { CHAT_PAIR_BUDGET, planBlend, planSeconds } from "./plan";
export type * from "./types";
