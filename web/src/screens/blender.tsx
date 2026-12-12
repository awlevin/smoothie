import { useState } from "react";
import { client, planBlend, planSeconds } from "@/api";
import { formatCount, formatDuration } from "@/lib/format";
import { Screen } from "@/shell/screen";
import { totalPairs, useIngredientCounts, useStore, yourPairs } from "@/state/store";
import { ArrowLeftIcon, Button, InfoIcon, KeyIcon, LockIcon, TextField } from "@/ui";

const model = {
  name: "Inkling-2-Mini",
  where: "Trains on Tinker, with your own key",
  blurb:
    "A 26B mixture-of-experts model that runs only 3.4B parameters at a time, so it's quick and cheap to talk to. Jacob Posel's tweet writer is built on it.",
  facts: ["Roughly $1–2 a blend", "Your data goes to Tinker"],
};

export function BlenderScreen() {
  const goTo = useStore((s) => s.goTo);
  const tinkerKey = useStore((s) => s.tinkerKey);
  const setTinkerKey = useStore((s) => s.setTinkerKey);
  const pantry = useStore((s) => s.pantry);
  const keySaved = pantry.status === "ready" && pantry.engine.tinkerKey;
  const keyFromEnv = pantry.status === "ready" && pantry.engine.tinkerKeyFrom === "env";
  const [saving, setSaving] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const counts = useIngredientCounts();
  const [showRecipe, setShowRecipe] = useState(false);
  const pairs = totalPairs(counts);
  const yours = yourPairs(counts);
  const plan = planBlend(pairs);
  const typed = tinkerKey.trim();
  const keyLooksRight = typed.startsWith("tml-") && typed.length >= 8;
  const keyLooksWrong = typed.length >= 4 && !typed.startsWith("tml-");
  const ready = keyLooksRight || (keySaved && typed.length === 0);

  async function start() {
    if (typed) {
      setSaving(true);
      setKeyError(null);
      try {
        await client.saveTinkerKey(typed);
      } catch (e) {
        setKeyError(e instanceof Error ? e.message : String(e));
        return;
      } finally {
        setSaving(false);
      }
    }
    goTo("blend");
  }

  return (
    <Screen
      title="Your blender"
      intro="This is the model your writing gets blended into. It trains in the cloud on Tinker, with your own key."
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
          <Button size="lg" disabled={!ready || saving} onClick={start}>
            {saving ? "Saving your key" : "Start blending"}
          </Button>
        </>
      }
    >
      <section
        aria-labelledby="model-name"
        className="flex flex-col gap-5 rounded-panel bg-surface p-6 ring-2 ring-ink lg:p-7"
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="model-name" className="text-xl font-bold">
              {model.name}
            </h2>
            <span className="text-ink-soft">{model.where}</span>
          </div>
          <p className="max-w-[64ch]">{model.blurb}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {model.facts.map((f) => (
              <li key={f} className="rounded-full bg-wash px-2.5 py-0.5 text-sm">
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-5 border-t border-line pt-5 md:grid-cols-2 md:gap-8">
          <TextField
            label="Tinker API key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder={keySaved ? "Saved. Paste a new one to replace it" : "tml-…"}
            value={tinkerKey}
            onChange={(e) => setTinkerKey(e.target.value)}
            leading={<KeyIcon className="size-4" />}
            hint={
              keyError || keyLooksWrong ? (
                <span className="text-berry-deep">
                  {keyError ??
                    "Tinker keys start with tml-. Copy it again from the Tinker console."}
                </span>
              ) : (
                <>
                  {keyFromEnv
                    ? "Using the key from your .env file or shell."
                    : keySaved
                      ? "Your key is in your Mac's Keychain."
                      : "Saved in your Mac's Keychain."}{" "}
                  <a
                    href="https://thinkingmachines.ai/tinker/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink"
                  >
                    Get a key
                  </a>
                </>
              )
            }
          />
          <div className="flex gap-3 rounded-field bg-mango-wash p-4 text-sm">
            <LockIcon className="mt-0.5 size-4 shrink-0 text-mango-deep" />
            <p>
              <span className="font-semibold">Where your data goes.</span> Your {formatCount(yours)}{" "}
              pairs{counts.base > 0 ? ", plus the base," : ""} go to Tinker to train a model only
              you can use. Their terms say they won't train their own models on it. Their staff may
              review it for safety, and they keep it as long as they need to run the service.{" "}
              <a
                href="https://thinkingmachines.ai/legal/terms/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline underline-offset-2"
              >
                Read their terms
              </a>
            </p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-panel bg-surface/60 p-6 ring-1 ring-line">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-bold">The recipe</h2>
            <p className="text-ink-soft">
              Three passes over {formatCount(pairs)} pairs. Expect it to take{" "}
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
