import { client } from "@/api";
import type { CompareModelId } from "@/api/types";
import { type Round, useStore } from "@/state/store";
import { cn } from "@/ui";
import { ResponseCell } from "./response-cell";

const letters = ["A", "B", "C", "D"];

function Prompt({ round }: { round: Round }) {
  const starter = round.starter;
  if (!starter) {
    return (
      <div className="flex flex-col items-start gap-1">
        <span className="pl-3 text-xs text-ink-soft">You asked</span>
        <p className="max-w-[60ch] rounded-2xl rounded-bl-md bg-ink px-4 py-2.5 text-yogurt">
          {round.text}
        </p>
      </div>
    );
  }
  const note = `${starter.sourceLabel}. Held out, so it never saw this while training.`;
  if ("brief" in starter.prompt) {
    return (
      <div className="flex flex-col items-start gap-1">
        <span className="pl-1 text-xs text-ink-soft">{note}</span>
        <p className="max-w-[60ch] rounded-2xl border-2 border-dashed border-line-strong bg-surface px-4 py-2.5">
          <span className="block text-xs text-ink-soft">Brief</span>
          {starter.prompt.brief}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="pl-3 text-xs text-ink-soft">{note}</span>
      <p className="max-w-[60ch] rounded-2xl rounded-bl-md bg-wash px-4 py-2.5">
        <span className="block text-xs font-semibold text-ink-soft">{starter.prompt.from}</span>
        {starter.prompt.text}
      </p>
    </div>
  );
}

const { compareModels } = client;

export function RoundView({ round }: { round: Round }) {
  const blind = useStore((s) => s.blind);
  const keys = useStore((s) => s.keys);
  const hasKey = (id: CompareModelId) => {
    const m = compareModels.find((x) => x.id === id);
    return !m || m.keyProvider === "tinker" || keys[m.keyProvider];
  };

  // Blind mode only shuffles models that can answer, so an empty column can't give the game away.
  const order: CompareModelId[] = blind
    ? round.blindOrder.filter(hasKey)
    : compareModels.map((m) => m.id);
  const revealed = !blind || round.guess !== undefined;
  const showActual = Boolean(round.starter) && revealed;
  const sittingOut = blind ? compareModels.filter((m) => !hasKey(m.id)) : [];
  const columns = order.length + (showActual ? 1 : 0);

  return (
    <section className="flex flex-col gap-4">
      <Prompt round={round} />
      <div
        className={cn(
          "grid gap-3 md:grid-cols-2",
          columns >= 4 && "xl:grid-cols-4",
          columns === 3 && "xl:grid-cols-3",
        )}
      >
        {order.map((id, i) => {
          const model = compareModels.find((m) => m.id === id);
          if (!model) return null;
          return (
            <ResponseCell
              key={id}
              round={round}
              model={model}
              blindLabel={blind ? letters[i] : undefined}
              revealed={revealed}
            />
          );
        })}
        {showActual && round.starter && (
          <article className="flex min-h-40 flex-col gap-3 rounded-[1.25rem] border-2 border-dashed border-line-strong p-5">
            <header className="flex flex-col">
              <h3 className="font-bold">
                {round.starter.ingredient === "chats"
                  ? "What you really said"
                  : "What you really wrote"}
              </h3>
              <span className="text-xs text-ink-soft">The real answer, kept out of training</span>
            </header>
            <p className="max-w-[60ch] whitespace-pre-line">{round.starter.actual}</p>
          </article>
        )}
      </div>
      {sittingOut.length > 0 && (
        <p className="text-sm text-ink-soft">
          {sittingOut.map((m) => m.name).join(" and ")} sits out of blind mode until you add a key.
        </p>
      )}
    </section>
  );
}
