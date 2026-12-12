import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { client } from "@/api";
import type { CompareModel } from "@/api/types";
import type { Round } from "@/state/store";
import { useStore } from "@/state/store";
import { Button, CheckIcon, cn, KeyIcon, TextField } from "@/ui";

const CHARS_PER_TICK = 2;
const TICK_MS = 22;

function useReply(round: Round, model: CompareModel, enabled: boolean) {
  const [full, setFull] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    client.reply(model.id, round.text, round.starter).then(
      (text) => {
        if (live) setFull(text);
      },
      (e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [enabled, model.id, round.text, round.starter]);

  useEffect(() => {
    if (full === null) return;
    if (reduceMotion) {
      setShown(full.length);
      return;
    }
    const id = setInterval(() => {
      setShown((n) => {
        if (n >= full.length) {
          clearInterval(id);
          return n;
        }
        return n + CHARS_PER_TICK;
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [full, reduceMotion]);

  return {
    text: full?.slice(0, shown) ?? null,
    done: full !== null && shown >= full.length,
    error,
  };
}

function AddKey({ provider }: { provider: "anthropic" | "openai" }) {
  const addKey = useStore((s) => s.addKey);
  const [value, setValue] = useState("");
  const name = provider === "openai" ? "OpenAI" : "Anthropic";
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) addKey(provider);
      }}
    >
      <p className="text-ink-soft">Add an {name} key to see this model's answer.</p>
      <TextField
        aria-label={`${name} API key`}
        type="password"
        autoComplete="off"
        placeholder={provider === "openai" ? "sk-…" : "sk-ant-…"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        leading={<KeyIcon className="size-4" />}
      />
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        disabled={!value.trim()}
        className="self-start"
      >
        Add key
      </Button>
    </form>
  );
}

export interface ResponseCellProps {
  round: Round;
  model: CompareModel;
  /** Blind mode: a letter instead of the name until the guess. */
  blindLabel?: string;
  revealed: boolean;
}

export function ResponseCell({ round, model, blindLabel, revealed }: ResponseCellProps) {
  const keys = useStore((s) => s.keys);
  const guess = useStore((s) => s.guess);
  const hasKey = model.keyProvider === "tinker" || keys[model.keyProvider];
  const { text, done, error } = useReply(round, model, hasKey);
  const hidden = blindLabel !== undefined && !revealed;
  const isSmoothie = model.id === "smoothie";
  const picked = round.guess === model.id;

  return (
    <article
      className={cn(
        "flex min-h-40 flex-col gap-3 rounded-[1.25rem] p-5 transition-shadow",
        !hidden && isSmoothie
          ? "bg-berry-wash/60 ring-1 ring-berry/25"
          : "bg-surface ring-1 ring-line",
        picked && "ring-2 ring-ink",
      )}
    >
      <header className="flex items-baseline justify-between gap-3">
        {hidden ? (
          <h3 className="font-bold">Option {blindLabel}</h3>
        ) : (
          <div className="flex flex-col">
            <h3 className="font-bold">{model.name}</h3>
            <span className="text-xs text-ink-soft">{model.detail}</span>
          </div>
        )}
        {revealed && picked && (
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
              isSmoothie ? "bg-kiwi-wash text-kiwi-deep" : "bg-berry-wash text-berry-deep",
            )}
          >
            {isSmoothie ? "Your pick. Correct!" : "Your pick"}
          </span>
        )}
      </header>

      {!hasKey && model.keyProvider !== "tinker" ? (
        <AddKey provider={model.keyProvider} />
      ) : error ? (
        <p role="alert" className="text-berry-deep">
          {error}
        </p>
      ) : text === null ? (
        <p className="flex gap-1 py-2" role="status" aria-label="Writing">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="size-2 rounded-full bg-ink-faint motion-safe:animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </p>
      ) : (
        <p className="max-w-[60ch] whitespace-pre-line">{text}</p>
      )}

      {hidden && done && (
        <Button
          variant="secondary"
          size="sm"
          icon={<CheckIcon className="size-3.5" />}
          className="mt-auto self-start"
          onClick={() => guess(round.id, model.id)}
        >
          This one's mine
        </Button>
      )}
    </article>
  );
}
