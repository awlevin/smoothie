import { useEffect, useState } from "react";
import { client } from "@/api";
import type { Pair } from "@/api/types";
import { ingredientColors } from "@/shell/use-glass";
import { usePicks, useStore } from "@/state/store";
import { Button, CloseIcon, RefreshIcon } from "@/ui";

const PAGE = 4;

function sourceOf(pair: Pair): { label: string; color: string } {
  const color = ingredientColors[pair.kind === "chat" ? "chats" : pair.ingredient];
  return { label: pair.sourceLabel, color };
}

/** Training pairs for the current picks, your own first, then the base. Held-out ones stay hidden. */
function usePairs(): Pair[] {
  const picks = usePicks();
  const removed = useStore((s) => s.removedPairs);
  const [pairs, setPairs] = useState<Pair[]>([]);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      client.pairs(picks).then(
        (all) => {
          if (!live) return;
          const train = all.filter((p) => !p.heldOut);
          const own = train.filter((p) => p.kind === "chat" || p.ingredient !== "base");
          const base = train.filter((p) => p.kind === "brief" && p.ingredient === "base");
          // Interleave so a big base doesn't push your own writing off the first page.
          const mixed: Pair[] = [];
          for (let i = 0; i < Math.max(own.length, base.length); i++) {
            const a = own[i];
            const b = base[i];
            if (a) mixed.push(a);
            if (b) mixed.push(b);
          }
          setPairs(mixed);
        },
        () => live && setPairs([]),
      );
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [picks]);
  return pairs.filter((p) => !removed.has(p.id));
}

function PairCard({ pair, onRemove }: { pair: Pair; onRemove: () => void }) {
  const source = sourceOf(pair);
  return (
    <article className="group flex flex-col gap-4 rounded-[1.25rem] bg-surface p-5 ring-1 ring-line">
      <header className="flex items-center gap-2 text-sm text-ink-soft">
        <span aria-hidden className="size-2 rounded-full" style={{ background: source.color }} />
        <span className="flex-1 truncate">{source.label}</span>
        <Button
          variant="ghost"
          size="sm"
          className="-my-1 -mr-2 size-8 px-0"
          aria-label="Remove this pair from training"
          title="Not your voice? Remove it."
          onClick={onRemove}
        >
          <CloseIcon className="size-4" />
        </Button>
      </header>

      {pair.kind === "chat" ? (
        <div className="flex flex-col gap-1.5">
          {pair.context.map((m, i) =>
            m.from === "You" ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines can repeat and never reorder
              <div key={i} className="flex max-w-[85%] flex-col items-end gap-0.5 self-end">
                <span className="pr-3 text-xs text-ink-soft">You, earlier</span>
                <p className="rounded-2xl rounded-br-md bg-ink/10 px-3.5 py-2">{m.text}</p>
              </div>
            ) : (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines can repeat and never reorder
              <div key={i} className="flex max-w-[85%] flex-col items-start gap-0.5">
                <span className="pl-3 text-xs text-ink-soft">{m.from}</span>
                <p className="rounded-2xl rounded-bl-md bg-wash px-3.5 py-2">{m.text}</p>
              </div>
            ),
          )}
          <div className="mt-2 flex max-w-[85%] flex-col items-end gap-0.5 self-end">
            <span className="pr-3 text-xs text-ink-soft">You, the answer it learns</span>
            <p className="rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-yogurt">{pair.reply}</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="rounded-2xl bg-wash px-3.5 py-2.5">
            <span className="block text-xs text-ink-soft">
              {pair.ingredient === "base" ? "Brief" : "Brief, written by Smoothie"}
            </span>
            {pair.brief}
          </p>
          <div className="border-l-2 border-ink pl-3.5">
            <span className="block text-xs text-ink-soft">
              {pair.ingredient === "base"
                ? "A person wrote, the answer it learns"
                : "You wrote, the answer it learns"}
            </span>
            <p className="max-w-[60ch]">{pair.text}</p>
          </div>
        </div>
      )}
    </article>
  );
}

export function PairPreview() {
  const pairs = usePairs();
  const removePair = useStore((s) => s.removePair);
  const [offset, setOffset] = useState(0);
  const start = pairs.length > PAGE ? offset % pairs.length : 0;
  const shown = [...pairs, ...pairs].slice(start, start + Math.min(PAGE, pairs.length));

  return (
    <section aria-labelledby="pairs-heading" className="flex flex-col gap-4 pt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="pairs-heading" className="text-xl font-bold">
            What it will learn from
          </h2>
          <p className="max-w-[60ch] text-ink-soft">
            Each pair is a prompt and the answer you really wrote. Remove any that don't sound like
            you.
          </p>
        </div>
        {pairs.length > PAGE && (
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshIcon className="size-4" />}
            onClick={() => setOffset((o) => o + PAGE)}
          >
            Show others
          </Button>
        )}
      </div>

      {shown.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((pair) => (
            <PairCard key={pair.id} pair={pair} onRemove={() => removePair(pair.id)} />
          ))}
        </div>
      ) : (
        <p className="rounded-panel border-2 border-dashed border-line-strong px-6 py-10 text-center text-ink-soft">
          Pick a chat, post, or site above to see sample pairs.
        </p>
      )}
    </section>
  );
}
