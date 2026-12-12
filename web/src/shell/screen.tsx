import type { ReactNode } from "react";
import { cn } from "@/ui";

export interface ScreenProps {
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}

export function Screen({ title, intro, aside, footer, wide = false, children }: ScreenProps) {
  return (
    <main className="flex min-h-dvh min-w-0 flex-1 flex-col">
      <div
        className={cn(
          "mx-auto flex w-full flex-1 flex-col gap-8 px-5 pt-6 pb-10 lg:px-12 lg:pt-14",
          wide ? "max-w-[1320px]" : "max-w-[960px]",
        )}
      >
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex max-w-[60ch] flex-col gap-3">
            <h1 className="font-display text-[2.25rem] leading-[1.1] tracking-tight lg:text-display">
              {title}
            </h1>
            {intro && <p className="text-lg text-ink-soft">{intro}</p>}
          </div>
          {aside}
        </header>
        {children}
      </div>
      {footer && (
        <footer className="sticky bottom-0 border-t border-line bg-yogurt/90 backdrop-blur">
          <div
            className={cn(
              "mx-auto flex w-full items-center gap-4 px-5 py-4 lg:px-12",
              wide ? "max-w-[1320px]" : "max-w-[960px]",
            )}
          >
            {footer}
          </div>
        </footer>
      )}
    </main>
  );
}
