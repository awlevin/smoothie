import { formatCount } from "@/lib/format";
import { base } from "@/mock/data";
import { ingredientColors } from "@/shell/use-glass";
import { useStore } from "@/state/store";
import { Switch } from "@/ui";

export function BasePanel() {
  const useBase = useStore((s) => s.useBase);
  const setUseBase = useStore((s) => s.setUseBase);
  return (
    <section
      aria-labelledby="base-heading"
      className="flex flex-col gap-4 rounded-panel bg-surface p-6 ring-1 ring-line sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex gap-4">
        <span
          aria-hidden
          className="mt-1.5 size-3 shrink-0 rounded-full"
          style={{ background: ingredientColors.base }}
        />
        <div className="flex max-w-[62ch] flex-col gap-1">
          <h2 id="base-heading" className="text-lg font-bold">
            A base of human writing
          </h2>
          <p className="text-ink-soft">
            {formatCount(base.pairs)} posts from {base.writers} writers, from{" "}
            <a
              href={base.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink"
            >
              Jacob Posel's open dataset
            </a>
            . It teaches the model to sound like a person. Your writing below makes it sound like
            you.
          </p>
        </div>
      </div>
      <div className="shrink-0 pl-7 sm:pl-0">
        <Switch checked={useBase} onCheckedChange={setUseBase} label="Use the base" />
      </div>
    </section>
  );
}
