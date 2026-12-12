import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { client } from "@/api";
import { formatCount, formatEta } from "@/lib/format";
import { Screen } from "@/shell/screen";
import { cancelBlend, skipBlend, startBlend } from "@/state/blend-run";
import { totalPairs, useIngredientCounts, useStore } from "@/state/store";
import { Button, ProgressBar, Sparkline } from "@/ui";

export function BlendScreen() {
  const blend = useStore((s) => s.blend);
  const goTo = useStore((s) => s.goTo);
  const counts = useIngredientCounts();
  const pairs = totalPairs(counts);

  useEffect(() => {
    startBlend(pairs);
  }, [pairs]);

  const event = blend.status === "running" || blend.status === "done" ? blend.event : null;
  const losses = blend.status === "idle" ? [] : blend.losses;
  const done = blend.status === "done";
  const failed = blend.status === "failed" ? blend.error : null;
  const progress = event
    ? event.phase === "packing"
      ? 0.02
      : event.phase === "done"
        ? 1
        : Math.min(0.99, event.step / event.totalSteps)
    : 0;
  const message = done ? "All blended" : (event?.message ?? "Warming up the blender");

  if (failed !== null) {
    return (
      <Screen
        title="The blend stopped"
        intro="Fix what the message below says, then try again."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                cancelBlend();
                goTo("blender");
              }}
            >
              Back to the blender
            </Button>
            <Button
              size="lg"
              className="ml-auto"
              onClick={() => {
                cancelBlend();
                startBlend(pairs);
              }}
            >
              Try again
            </Button>
          </>
        }
      >
        <p
          role="alert"
          className="rounded-panel bg-berry-wash p-6 font-semibold text-berry-deep ring-1 ring-berry/25"
        >
          {failed}
        </p>
      </Screen>
    );
  }

  return (
    <Screen
      title={done ? "Your Smoothie is ready" : "Blending"}
      intro={
        done
          ? "It learned from everything you picked. Time for a taste."
          : "You can leave this page. The blend keeps going as long as Smoothie is running."
      }
      footer={
        done ? (
          <Button size="lg" className="ml-auto" onClick={() => goTo("pour")}>
            Meet your Smoothie
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                cancelBlend();
                goTo("blender");
              }}
            >
              Stop blending
            </Button>
            {!client.live && (
              <Button variant="ghost" size="sm" className="ml-auto" onClick={skipBlend}>
                Demo: skip to the end
              </Button>
            )}
          </>
        )
      }
    >
      <section className="flex flex-col gap-5 rounded-panel bg-surface p-6 ring-1 ring-line lg:p-9">
        <div aria-live="polite" className="min-h-[2.3rem] overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={message}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="text-2xl font-bold tracking-tight"
            >
              {message}
            </motion.p>
          </AnimatePresence>
        </div>

        <ProgressBar value={progress} label="Blend progress" active={!done} className="h-6" />

        <div className="flex flex-wrap items-baseline justify-between gap-2 text-ink-soft">
          <span className="tabular-nums">
            {event && event.phase !== "packing"
              ? `Step ${formatCount(event.step)} of ${formatCount(event.totalSteps)}`
              : "Getting ready"}
          </span>
          <span className="font-semibold text-ink tabular-nums">
            {done
              ? "Done"
              : event?.etaSeconds != null
                ? formatEta(event.etaSeconds)
                : "Working out how long"}
          </span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <div className="flex flex-col gap-1 rounded-panel bg-surface/60 p-6 ring-1 ring-line">
          <span className="text-sm text-ink-soft">Pass</span>
          <span className="text-2xl font-bold tabular-nums">
            {event ? `${event.epoch} of ${event.epochs}` : "–"}
          </span>
          <span className="mt-auto pt-2 text-sm text-ink-soft">
            Each pass reads all {formatCount(pairs)} pairs once.
          </span>
        </div>
        <div className="flex flex-col gap-2 rounded-panel bg-surface/60 p-6 ring-1 ring-line">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-ink-soft">How well it predicts your writing</span>
            <span className="text-sm font-semibold tabular-nums">
              {event?.loss != null ? `Loss ${event.loss.toFixed(2)}` : ""}
            </span>
          </div>
          <Sparkline
            values={losses}
            label="Training loss over time, going down"
            className="h-14 w-full text-berry"
          />
          <span className="text-sm text-ink-soft">
            Lower is better. It drops fast, then settles.
          </span>
        </div>
      </section>
    </Screen>
  );
}
