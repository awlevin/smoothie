import { client } from "@/api";
import type { BlendEvent, BlendPlan } from "@/api/types";
import { useStore } from "./store";

/** The one training run. Lives outside React so re-renders and remounts don't restart it. */
let run: { cancel: () => void; plan: BlendPlan } | null = null;

export function startBlend(pairs: number): void {
  if (run || useStore.getState().blend.status !== "idle") return;
  const plan = client.planBlend(pairs);
  const losses: number[] = [];
  useStore.getState().setBlend({ status: "running", event: null, losses });
  const handle = client.startBlend(plan, (event) => {
    if (event.loss !== null && event.phase === "training") losses.push(event.loss);
    if (event.phase === "done") {
      run = null;
      useStore.getState().setBlend({ status: "done", event, losses: [...losses] });
    } else {
      useStore.getState().setBlend({ status: "running", event, losses: [...losses] });
    }
  });
  run = { cancel: handle.cancel, plan };
}

export function cancelBlend(): void {
  run?.cancel();
  run = null;
  useStore.getState().setBlend({ status: "idle" });
}

/** Mock only: jump to a finished run. */
export function skipBlend(): void {
  const current = useStore.getState().blend;
  if (!run || current.status !== "running") return;
  const { plan } = run;
  run.cancel();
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
