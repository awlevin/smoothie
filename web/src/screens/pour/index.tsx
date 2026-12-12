import { useEffect, useRef, useState } from "react";
import { client } from "@/api";
import { pickStarters } from "@/api/starters";
import type { Starter } from "@/api/types";
import { Screen } from "@/shell/screen";
import { currentPicks, useStore } from "@/state/store";
import { ArrowUpIcon, Button, ChatIcon, cn, FileIcon, Switch } from "@/ui";
import { Reveal } from "./reveal";
import { RoundView } from "./round-view";

function starterText(s: Starter): string {
  return "brief" in s.prompt ? s.prompt.brief : s.prompt.text;
}

function StarterButton({ starter, compact }: { starter: Starter; compact?: boolean }) {
  const ask = useStore((s) => s.ask);
  const Icon = starter.ingredient === "chats" ? ChatIcon : FileIcon;
  return (
    <button
      type="button"
      onClick={() => ask({ starter })}
      className={cn(
        "flex text-left transition-colors hover:ring-ink",
        compact
          ? "max-w-full items-center gap-2 rounded-full bg-surface py-1.5 pr-4 pl-3 text-sm ring-1 ring-line"
          : "flex-col gap-3 rounded-[1.25rem] bg-surface p-5 ring-1 ring-line",
      )}
    >
      <span className="flex items-center gap-2 text-sm text-ink-soft">
        <Icon className="size-4 shrink-0" />
        {!compact && starter.sourceLabel}
      </span>
      <span className={cn(compact ? "truncate" : "text-lg font-semibold")}>
        {"brief" in starter.prompt ? starterText(starter) : `“${starterText(starter)}”`}
      </span>
    </button>
  );
}

function Composer() {
  const ask = useStore((s) => s.ask);
  const [text, setText] = useState("");
  return (
    <form
      className="flex h-13 w-full items-center gap-2 rounded-full bg-surface pr-1.5 pl-5 ring-1 ring-line-strong focus-within:ring-2 focus-within:ring-ink"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        ask({ text: text.trim() });
        setText("");
      }}
    >
      <input
        aria-label="Message all models"
        placeholder="Text it something, or give it a brief"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-faint focus-visible:outline-none"
      />
      <Button type="submit" aria-label="Send" disabled={!text.trim()} className="size-10 px-0">
        <ArrowUpIcon className="size-4.5" />
      </Button>
    </form>
  );
}

const MAX_STARTERS = 3;

/** Held-out moments from your own writing, a few at a time. */
function useStarters(): Starter[] {
  const [starters, setStarters] = useState<Starter[]>([]);
  useEffect(() => {
    let live = true;
    client.starters(currentPicks()).then(
      (all) => live && setStarters(pickStarters(all, MAX_STARTERS * 3)),
      () => live && setStarters([]),
    );
    return () => {
      live = false;
    };
  }, []);
  return starters;
}

export function PourScreen() {
  const revealed = useStore((s) => s.revealed);
  const setRevealed = useStore((s) => s.setRevealed);
  const blind = useStore((s) => s.blind);
  const setBlind = useStore((s) => s.setBlind);
  const rounds = useStore((s) => s.rounds);
  const list = useRef<HTMLDivElement>(null);
  const starters = useStarters();

  const usedStarters = new Set(rounds.map((r) => r.starter?.id).filter(Boolean));
  const unused = starters.filter((s) => !usedStarters.has(s.id));
  const guessed = rounds.filter((r) => r.guess !== undefined);
  const right = guessed.filter((r) => r.guess === "smoothie").length;

  useEffect(() => {
    // Bring the new round's prompt to the top; its answers grow in below it.
    if (rounds.length > 0)
      list.current?.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [rounds.length]);

  if (!revealed) return <Reveal onDone={() => setRevealed(true)} />;

  return (
    <Screen
      wide
      title="Taste test"
      intro={
        client.live
          ? "Ask it anything, or start with something you've really been asked. The same model before blending answers next to it."
          : "Ask it anything, or start with something you've really been asked. Two other models answer next to it."
      }
      aside={
        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <Switch checked={blind} onCheckedChange={setBlind} label="Blind mode" />
          <span className="text-sm text-ink-soft">
            {blind
              ? guessed.length > 0
                ? `You spotted yours in ${right} of ${guessed.length} ${guessed.length === 1 ? "round" : "rounds"}`
                : "Names are hidden. Can you spot yours?"
              : "Hide the names and guess"}
          </span>
        </div>
      }
      footer={
        <div className="flex w-full flex-col gap-3">
          {rounds.length > 0 && unused.length > 0 && (
            <div className="flex gap-2 overflow-x-auto">
              {unused.map((s) => (
                <StarterButton key={s.id} starter={s} compact />
              ))}
            </div>
          )}
          <Composer />
        </div>
      }
    >
      {rounds.length === 0 ? (
        <section aria-labelledby="starters-heading" className="flex flex-col gap-4">
          <h2 id="starters-heading" className="text-xl font-bold">
            Try one of these
          </h2>
          <p className="-mt-2 max-w-[60ch] text-ink-soft">
            Real moments from your own writing that Smoothie kept out of training, so you can see
            how close it gets.
          </p>
          {starters.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-3">
              {starters.slice(0, MAX_STARTERS).map((s) => (
                <StarterButton key={s.id} starter={s} />
              ))}
            </div>
          ) : (
            <p className="rounded-panel border-2 border-dashed border-line-strong px-6 py-10 text-center text-ink-soft">
              None held out this time. Pick more chats next blend, or type something below.
            </p>
          )}
        </section>
      ) : (
        <div ref={list} className="flex flex-col gap-12 *:scroll-mt-8">
          {rounds.map((r) => (
            <RoundView key={r.id} round={r} />
          ))}
        </div>
      )}
    </Screen>
  );
}
