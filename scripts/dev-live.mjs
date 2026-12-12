// Run the engine (API only) and the Vite UI together, against your real data.
// Ctrl+C stops both.
import { spawn } from "node:child_process";

const procs = [
  spawn("uv", ["run", "smoothie", "--dev"], { cwd: "engine", stdio: "inherit" }),
  spawn("pnpm", ["--filter", "web", "dev"], {
    stdio: "inherit",
    env: { ...process.env, VITE_SMOOTHIE_ENGINE: "1" },
  }),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const p of procs) p.kill("SIGINT");
  process.exitCode = code;
}
for (const p of procs) p.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
