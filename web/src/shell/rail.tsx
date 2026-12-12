import { Glass } from "@/glass/glass";
import { formatCount } from "@/lib/format";
import { type Step, stepLabels, steps, useStore } from "@/state/store";
import { CheckIcon, cn, LockIcon } from "@/ui";
import { useGlass } from "./use-glass";

function glassCaption(totalPairs: number, status: string, pct: number): string {
  if (status === "done") return "Blended and ready";
  if (status === "running") return `Blending, ${pct}%`;
  if (totalPairs === 0) return "Empty. Add some ingredients.";
  return `${formatCount(totalPairs)} pairs in the glass`;
}

export function Rail() {
  const step = useStore((s) => s.step);
  const reached = useStore((s) => s.reached);
  const goTo = useStore((s) => s.goTo);
  const blend = useStore((s) => s.blend);
  const glass = useGlass();
  const pct =
    blend.status === "running" && blend.event
      ? Math.round((blend.event.step / blend.event.totalSteps) * 100)
      : 0;
  const blendLocked = blend.status === "running";

  return (
    <aside className="flex shrink-0 flex-col gap-6 border-line px-5 pt-5 pb-4 lg:sticky lg:top-0 lg:h-dvh lg:w-[268px] lg:gap-8 lg:border-r lg:px-7 lg:pt-8 lg:pb-7">
      <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-start lg:gap-7">
        <p className="font-display text-[1.875rem] leading-none tracking-tight">Smoothie</p>
        <div className="flex items-center gap-3 lg:w-full lg:flex-col lg:items-stretch lg:gap-3">
          <Glass
            {...glass}
            label={glassCaption(glass.totalPairs, blend.status, pct)}
            className="h-14 w-auto lg:mx-auto lg:h-auto lg:w-[148px]"
          />
          <p
            aria-hidden
            className="max-w-28 text-xs text-ink-soft lg:max-w-none lg:text-center lg:text-sm"
          >
            {glassCaption(glass.totalPairs, blend.status, pct)}
          </p>
        </div>
      </div>

      <nav aria-label="Steps">
        <ol className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-1">
          {steps.map((s: Step, i) => {
            const current = s === step;
            const done = i < reached || (s === "blend" && blend.status === "done");
            const canVisit = i <= reached && !(blendLocked && s !== "blend");
            return (
              <li key={s} className="shrink-0">
                <button
                  type="button"
                  disabled={!canVisit}
                  aria-current={current ? "step" : undefined}
                  onClick={() => goTo(s)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 text-left text-sm font-semibold transition-colors lg:text-base",
                    current ? "bg-surface shadow-float" : "hover:bg-wash",
                    !canVisit && "cursor-default text-ink-faint hover:bg-transparent",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      current && "bg-ink text-yogurt",
                      !current && done && "bg-kiwi-wash text-kiwi-deep",
                      !current && !done && "ring-1 ring-inset ring-line-strong",
                    )}
                  >
                    {done && !current ? <CheckIcon className="size-3.5" /> : i + 1}
                  </span>
                  {stepLabels[s]}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <p className="mt-auto hidden items-start gap-2 text-xs text-ink-soft lg:flex">
        <LockIcon className="mt-0.5 size-3.5 shrink-0" />
        Runs on this Mac. Nothing leaves it until you start a blend.
      </p>
    </aside>
  );
}
