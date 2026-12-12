import type {
  BaseInfo,
  BlendEvent,
  Chat,
  CompareModel,
  EngineStatus,
  Message,
  Pair,
  Picks,
  SmoothieClient,
  Starter,
} from "./types";

/** The engine's pair shape, before it becomes the UI's. */
interface EnginePair {
  id: string;
  kind: "chat" | "brief";
  source: "base" | "chats" | "posts" | "sites";
  label: string;
  context: Message[];
  brief: string | null;
  text: string;
  heldOut: boolean;
}

const TOKEN_KEY = "smoothie-token";

/**
 * The engine opens the UI at `/#token=…`. Keep the token for this tab only and
 * take it out of the address bar. In dev, Vite's proxy adds it instead.
 */
export function takeToken(): string | null {
  const match = window.location.hash.match(/token=([\w-]+)/);
  if (match?.[1]) {
    sessionStorage.setItem(TOKEN_KEY, match[1]);
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  return sessionStorage.getItem(TOKEN_KEY);
}

/** FastAPI sends a string, or for bad input a list of `{msg}`. */
export function detailText(detail: unknown): string | null {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const msg = (detail[0] as { msg?: unknown } | undefined)?.msg;
    if (typeof msg === "string") return msg.replace(/^Value error, /, "");
  }
  return null;
}

export class EngineError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const compareModels: CompareModel[] = [
  {
    id: "smoothie",
    name: "Your Smoothie",
    detail: "Inkling-2-Mini, trained on you",
    keyProvider: "tinker",
  },
  {
    id: "base",
    name: "Inkling-2-Mini",
    detail: "The same model before blending",
    keyProvider: "tinker",
  },
];

function toPair(p: EnginePair): Pair {
  if (p.kind === "chat") {
    const chatId = p.id.split("-")[1] ?? "";
    return {
      id: p.id,
      kind: "chat",
      chatId,
      sourceLabel: p.label,
      context: p.context,
      reply: p.text,
      heldOut: p.heldOut,
    };
  }
  return {
    id: p.id,
    kind: "brief",
    ingredient: p.source === "chats" ? "posts" : p.source,
    sourceLabel: p.label,
    brief: p.brief ?? "",
    text: p.text,
    heldOut: p.heldOut,
  };
}

function picksBody(picks: Picks) {
  return { chatIds: picks.chatIds, useBase: picks.useBase, removed: picks.removed };
}

function promptFor(text: string, starter?: Starter): { mode: "chat" | "spark"; prompt: string } {
  if (!starter) return { mode: "chat", prompt: `Person 1: ${text}` };
  if ("brief" in starter.prompt) return { mode: "spark", prompt: `Spark: ${starter.prompt.brief}` };
  const thread = [...(starter.context ?? []), starter.prompt];
  return { mode: "chat", prompt: thread.map((m) => `${m.from}: ${m.text}`).join("\n") };
}

/** Read a `text/event-stream` body and hand each `data:` payload to `onData`. */
async function readEvents(body: ReadableStream<Uint8Array>, onData: (data: string) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let end = buffer.indexOf("\n\n");
    while (end >= 0) {
      const chunk = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      for (const line of chunk.split("\n")) {
        if (line.startsWith("data: ")) onData(line.slice(6));
      }
      end = buffer.indexOf("\n\n");
    }
  }
}

export function createHttpClient(token: string | null, origin = ""): SmoothieClient {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${origin}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      const detail = await res
        .json()
        .then((j: { detail?: unknown }) => detailText(j.detail))
        .catch(() => null);
      throw new EngineError(detail ?? `The engine said ${res.status}`, res.status);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  }

  async function pairs(picks: Picks): Promise<Pair[]> {
    const raw = await call<EnginePair[]>("POST", "/api/pairs", picksBody(picks));
    return raw.map(toPair);
  }

  return {
    live: true,
    ingredients: ["chats"],
    compareModels,
    status: () => call<EngineStatus>("GET", "/api/status"),
    base: () => call<BaseInfo>("GET", "/api/base"),
    chats: () => call<Chat[]>("GET", "/api/chats"),
    pairs,
    async starters(picks) {
      const held = (await pairs({ ...picks, useBase: false })).filter(
        (p) => p.kind === "chat" && p.heldOut,
      );
      return held.flatMap((p): Starter[] => {
        if (p.kind !== "chat") return [];
        const last = p.context[p.context.length - 1];
        if (!last) return [];
        return [
          {
            id: p.id,
            ingredient: "chats",
            sourceLabel: `From ${p.sourceLabel}`,
            prompt: last,
            context: p.context.slice(0, -1),
            actual: p.reply,
          },
        ];
      });
    },
    saveTinkerKey: (key) => call<void>("PUT", "/api/keys/tinker", { key }),
    async startBlend(picks, _plan, onEvent) {
      await call<{ id: string }>("POST", "/api/blend", picksBody(picks));
      const abort = new AbortController();
      fetch(`${origin}/api/blend/events`, { headers, signal: abort.signal })
        .then(async (res) => {
          if (!res.ok || !res.body) throw new EngineError("Lost the blend's progress", res.status);
          await readEvents(res.body, (data) => onEvent(JSON.parse(data) as BlendEvent));
        })
        .catch((e: unknown) => {
          if (abort.signal.aborted) return;
          onEvent({
            phase: "failed",
            step: 0,
            totalSteps: 0,
            epoch: 1,
            epochs: 1,
            loss: null,
            etaSeconds: null,
            message: "Lost touch with the engine",
            error: e instanceof Error ? e.message : String(e),
          });
        });
      return {
        cancel: () => {
          abort.abort();
          void call<void>("POST", "/api/blend/stop").catch(() => {});
        },
      };
    },
    async reply(model, text, starter) {
      if (model !== "smoothie" && model !== "base") {
        throw new EngineError("This model isn't available yet", 501);
      }
      const { mode, prompt } = promptFor(text, starter);
      const res = await call<{ text: string }>("POST", "/api/reply", { model, mode, prompt });
      return res.text;
    },
  };
}
