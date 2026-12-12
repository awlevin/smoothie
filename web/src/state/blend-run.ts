import { client, planBlend } from "@/api";
import type { BlendEvent, BlendHandle, BlendPlan } from "@/api/types";
import { currentPicks, useStore } from "./store";

/** The one training run. Lives outside React so re-renders and remounts don't restart it. */
let run: { handle: BlendHandle | null; plan: BlendPlan } | null = null;

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function startBlend(pairs: number): void {
  if (run || useStore.getState().blend.status !== "idle") return;
  const plan = planBlend(pairs);
  const losses: number[] = [];
  const set = useStore.getState().setBlend;
  set({ status: "running", event: null, losses });
  run = { handle: null, plan };

  const onEvent = (event: BlendEvent) => {
    if (event.loss !== null && event.phase === "training") losses.push(event.loss);
    if (event.phase === "done") {
      run = null;
      set({ status: "done", event, losses: [...losses] });
    } else if (event.phase === "failed") {
      run = null;
      set({ status: "failed", error: event.error ?? event.message, losses: [...losses] });
    } else if (event.phase === "stopped") {
      run = null;
      set({ status: "idle" });
    } else {
      set({ status: "running", event, losses: [...losses] });
    }
  };

  client.startBlend(currentPicks(), plan, onEvent).then(
    (handle) => {
      if (run) run.handle = handle;
      else handle.cancel();
    },
    (e: unknown) => {
      run = null;
      set({ status: "failed", error: errorText(e), losses: [] });
    },
  );
}

export function cancelBlend(): void {
  run?.handle?.cancel();
  run = null;
  useStore.getState().setBlend({ status: "idle" });
}

/** Mock only: jump to a finished run. */
export function skipBlend(): void {
  const current = useStore.getState().blend;
  if (client.live || !run || current.status !== "running") return;
  const { plan } = run;
  run.handle?.cancel();
  run = null;
  const losses = current.losses.length > 1 ? current.losses : [2.9, 2.1, 1.7, 1.45, 1.32];
  const event: BlendEvent = {
    phase: "done",
    step: plan.totalSteps,
    totalSteps: plan.totalSteps,
    epoch: plan.epochs,
    epochs: plan.epochs,
    loss: losses[losses.length - 1] ?? null,
    etaSeconds: 0,
    message: "Ready",
  };
  useStore.getState().setBlend({ status: "done", event, losses });
}
