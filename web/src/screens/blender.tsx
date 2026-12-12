import { useState } from "react";
import { planBlend, planSeconds } from "@/api/mock-client";
import { formatCount, formatDuration } from "@/lib/format";
import { Screen } from "@/shell/screen";
import { useIngredientCounts, useStore } from "@/state/store";
import { ArrowLeftIcon, Button, cn, InfoIcon, KeyIcon, LockIcon, TextField } from "@/ui";

interface Option {
  id: string;
  name: string;
  where: string;
  blurb: string;
  facts: string[];
  available: boolean;
}

const options: Option[] = [
  {
    id: "inkling-tinker",
    name: "Inkling-2-Mini",
    where: "Trains on Tinker, with your own key",
    blurb:
      "A 26B mixture-of-experts model that runs only 3.4B parameters at a time, so it's quick and cheap to talk to. Jacob Posel's tweet writer is built on it.",
    facts: ["Free tier works", "Your data goes to Tinker"],
    available: true,
  },
  {
    id: "qwen-mlx",
    name: "Qwen 3.5 4B",
    where: "Trains on this Mac with MLX",
    blurb: "Smaller and slower to train, but nothing ever leaves your computer.",
    facts: ["Needs Apple silicon", "Fully offline"],
    available: false,
  },
];

export function BlenderScreen() {
  const goTo = useStore((s) => s.goTo);
  const tinkerKey = useStore((s) => s.tinkerKey);
  const setTinkerKey = useStore((s) => s.setTinkerKey);
  const counts = useIngredientCounts();
  const [showRecipe, setShowRecipe] = useState(false);
  const pairs = counts.chats + counts.posts + counts.sites;
  const plan = planBlend(pairs);
  const keyLooksRight = tinkerKey.trim().length >= 8;

  return (
    <Screen
      title="Choose a blender"
      intro="This is the model your voice gets blended into. You can try a different one later."
      footer={
        <>
          <Button
            variant="ghost"
            icon={<ArrowLeftIcon className="size-4" />}
            onClick={() => goTo("ingredients")}
          >
            Back
          </Button>
          <p className="ml-auto hidden text-sm text-ink-soft sm:block">
            {formatCount(pairs)} pairs, {formatDuration(planSeconds(plan))}
          </p>
          <Button size="lg" disabled={!keyLooksRight} onClick={() => goTo("blend")}>
            Start blending
          </Button>
        </>
      }
    >
      <ul aria-label="Models" className="flex flex-col gap-3">
        {options.map((o) => {
          const selected = o.available;
          return (
            <li
              key={o.id}
              className={cn(
                "flex flex-col gap-5 rounded-panel p-6 transition-colors lg:p-7",
                selected ? "bg-surface ring-2 ring-ink" : "bg-transparent ring-1 ring-line",
              )}
            >
              <div className="flex items-start gap-4">
                <span
                  aria-hidden
                  className={cn(
                    "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full ring-2",
                    selected ? "ring-ink" : "ring-line-strong",
                  )}
                >
                  {selected && <span className="size-2.5 rounded-full bg-ink" />}
                </span>
                <div className="flex flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className={cn("text-xl font-bold", !o.available && "text-ink-soft")}>
                      {o.name}
                    </h2>
                    <span className="text-ink-soft">{o.where}</span>
                    {selected && <span className="sr-only">Selected</span>}
                    {!o.available && (
                      <span className="rounded-full bg-wash px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                        Coming soon
                      </span>
                    )}
                  </div>
                  <p className={cn("max-w-[64ch]", o.available ? "text-ink" : "text-ink-faint")}>
                    {o.blurb}
                  </p>
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {o.facts.map((f) => (
                      <li
                        key={f}
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-sm",
                          o.available ? "bg-wash text-ink" : "bg-wash/60 text-ink-faint",
                        )}
                      >
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {selected && (
                <div className="grid gap-5 border-t border-line pt-5 md:grid-cols-2 md:gap-8">
                  <TextField
                    label="Tinker API key"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="tk-…"
                    value={tinkerKey}
                    onChange={(e) => setTinkerKey(e.target.value)}
                    leading={<KeyIcon className="size-4" />}
                    hint={
                      <>
                        Saved in your Mac's Keychain.{" "}
                        <a
                          href="https://thinkingmachines.ai/tinker/"
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink"
                        >
                          Get a key
                        </a>
                      </>
                    }
                  />
                  <div className="flex gap-3 rounded-field bg-mango-wash p-4 text-sm">
                    <LockIcon className="mt-0.5 size-4 shrink-0 text-mango-deep" />
                    <p>
                      <span className="font-semibold">Where your data goes.</span> Your{" "}
                      {formatCount(pairs)} pairs are uploaded to Tinker to train a model only you
                      can use. Tinker's terms decide how long they keep it and whether they may use
                      it for anything else.{" "}
                      <a
                        href="https://thinkingmachines.ai/tinker/"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline underline-offset-2"
                      >
                        Read their terms
                      </a>
                    </p>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="flex flex-col gap-3 rounded-panel bg-surface/60 p-6 ring-1 ring-line">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-bold">The recipe</h2>
            <p className="text-ink-soft">
              Three passes over your {formatCount(pairs)} pairs. Expect it to take{" "}
              {formatDuration(planSeconds(plan))}.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowRecipe((v) => !v)}
            aria-expanded={showRecipe}
          >
            {showRecipe ? "Hide details" : "Show details"}
          </Button>
        </div>
        {showRecipe && (
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 pt-2 sm:grid-cols-4">
            {[
              ["Method", "LoRA fine-tune"],
              ["LoRA rank", String(plan.loraRank)],
              ["Passes (epochs)", String(plan.epochs)],
              ["Training steps", formatCount(plan.totalSteps)],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-sm text-ink-soft">{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-1 flex items-start gap-2 border-t border-line pt-4 text-sm text-ink-soft">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          <p>
            Extra smooth, a second polish that drafts, filters out AI tells, and retrains on the
            best, is coming soon.
          </p>
        </div>
      </section>
    </Screen>
  );
}
