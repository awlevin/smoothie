import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { PairSource } from "@/api/types";
import { Glass } from "@/glass/glass";
import { formatCount } from "@/lib/format";
import { useGlass } from "@/shell/use-glass";
import { useIngredientCounts, yourPairs } from "@/state/store";
import { Button } from "@/ui";

const sparks = [
  { x: -78, y: -40, c: "#e8336f" },
  { x: -52, y: -86, c: "#ffb21a" },
  { x: -12, y: -108, c: "#7bb534" },
  { x: 30, y: -100, c: "#e8336f" },
  { x: 66, y: -70, c: "#ffb21a" },
  { x: 86, y: -28, c: "#7bb534" },
];

function flavour(counts: Record<PairSource, number>): string {
  const names = { chats: "texts", posts: "posts", sites: "site copy" };
  const ranked = (Object.keys(names) as (keyof typeof names)[])
    .filter((k) => counts[k] > 0)
    .sort((a, b) => counts[b] - counts[a]);
  const [first, second, third] = ranked;
  const base = counts.base > 0 ? " on a base of human writing" : "";
  if (!first) return counts.base > 0 ? "A base of human writing." : "";
  if (!second) return `All ${names[first]}${base}.`;
  if (!third) return `Mostly ${names[first]}, with a splash of ${names[second]}${base}.`;
  return `Mostly ${names[first]}, a splash of ${names[second]}, a twist of ${names[third]}${base}.`;
}

export function Reveal({ onDone }: { onDone: () => void }) {
  const glass = useGlass();
  const counts = useIngredientCounts();
  const reduceMotion = useReducedMotion();
  const [filled, setFilled] = useState(Boolean(reduceMotion));
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setFilled(true), 350);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (filled) {
      const t = setTimeout(() => button.current?.focus(), reduceMotion ? 0 : 2300);
      return () => clearTimeout(t);
    }
  }, [filled, reduceMotion]);

  const delay = (s: number) => (reduceMotion ? 0 : s);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 overflow-hidden bg-yogurt px-6 text-center"
    >
      <div className="relative">
        {filled &&
          !reduceMotion &&
          sparks.map((s) => (
            <motion.span
              key={`${s.x}${s.y}`}
              aria-hidden
              className="absolute top-[18%] left-1/2 size-3 rounded-full"
              style={{ background: s.c }}
              initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
              animate={{ x: s.x, y: s.y, scale: [0, 1.2, 0.6], opacity: [0, 1, 0] }}
              transition={{ delay: 1.55, duration: 0.9, ease: "easeOut" }}
            />
          ))}
        <Glass
          layers={glass.layers}
          fill={filled ? 0.9 : 0}
          blend={1}
          swirl={filled}
          pourSeconds={1.4}
          label="Your Smoothie, poured"
          className="w-[180px] sm:w-[220px]"
        />
      </div>

      <motion.div
        className="flex flex-col items-center gap-3"
        initial={{ opacity: 0, y: 16 }}
        animate={filled ? { opacity: 1, y: 0 } : {}}
        transition={{ delay: delay(1.5), duration: 0.5 }}
      >
        <h1
          id="reveal-title"
          className="font-display text-[3rem] leading-none tracking-tight sm:text-[4.25rem]"
        >
          Meet your Smoothie
        </h1>
        <p className="max-w-[44ch] text-lg text-ink-soft">
          {yourPairs(counts) > 0
            ? `Blended from ${formatCount(yourPairs(counts))} things you wrote. `
            : ""}
          {flavour(counts)}
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={filled ? { opacity: 1 } : {}}
        transition={{ delay: delay(2), duration: 0.4 }}
      >
        <Button ref={button} size="lg" onClick={onDone}>
          Take a sip
        </Button>
      </motion.div>
    </div>
  );
}
