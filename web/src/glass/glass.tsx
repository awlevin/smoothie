import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import { cn } from "@/ui";
import { blendColor, type Layer, mix } from "./color";

export interface GlassProps {
  layers: Layer[];
  /** How full the glass is, 0..1. */
  fill: number;
  /** 0 shows separate layers, 1 shows one blended colour. */
  blend?: number;
  /** Moving surface and bubbles, for while it blends. */
  swirl?: boolean;
  /** Seconds for a slow, even pour instead of the default spring. */
  pourSeconds?: number;
  className?: string;
  label: string;
}

const TOP = 30;
const BOTTOM = 205;
const HEIGHT = BOTTOM - TOP;
const CUP = "M16 22 H144 L125 197 Q124 207 114 207 H46 Q36 207 35 197 Z";
const MIN_SHARE = 0.07;

/** Each layer's share of the liquid. Small ingredients still get a visible stripe. */
function shares(layers: Layer[]): number[] {
  const total = layers.reduce((n, l) => n + l.amount, 0);
  if (total === 0) return layers.map(() => 0);
  const raw = layers.map((l) => (l.amount > 0 ? Math.max(MIN_SHARE, l.amount / total) : 0));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((r) => r / sum);
}

export function Glass({
  layers,
  fill,
  blend = 0,
  swirl = false,
  pourSeconds,
  className,
  label,
}: GlassProps) {
  const id = useId().replace(/:/g, "");
  const reduceMotion = useReducedMotion();
  const blended = blendColor(layers);
  const parts = shares(layers);
  const liquid = Math.min(1, Math.max(0, fill)) * HEIGHT;
  const transition = reduceMotion
    ? { duration: 0 }
    : pourSeconds
      ? { duration: pourSeconds, ease: [0.45, 0, 0.25, 1] as const }
      : { type: "spring" as const, stiffness: 70, damping: 18 };

  let cursor = BOTTOM;
  const rects = layers.map((layer, i) => {
    const h = (parts[i] ?? 0) * liquid;
    cursor -= h;
    return { key: i, y: cursor, h, color: mix(layer.color, blended, blend) };
  });
  const surfaceY = BOTTOM - liquid;
  const topColor = [...rects].reverse().find((r) => r.h > 0)?.color ?? blended;
  const animateSurface = swirl && !reduceMotion;

  return (
    <svg viewBox="0 0 160 220" role="img" aria-label={label} className={cn("block", className)}>
      <defs>
        <clipPath id={`${id}-cup`}>
          <path d={CUP} />
        </clipPath>
      </defs>

      {/* Straw, behind the liquid so only the top shows */}
      <g transform="rotate(14 112 60)">
        <rect
          x="104"
          y="6"
          width="11"
          height="138"
          rx="5.5"
          fill="#fff"
          stroke="#2b1236"
          strokeWidth="3"
        />
        <path d="M104 22 h11 M104 40 h11 M104 58 h11" stroke="#ffb21a" strokeWidth="6" />
      </g>

      <path d={CUP} fill="#fff" fillOpacity="0.7" />

      <g clipPath={`url(#${id}-cup)`}>
        {rects.map((r) => (
          <motion.rect
            key={r.key}
            x={0}
            width={160}
            initial={false}
            animate={{ y: r.y, height: r.h + 1, fill: r.color }}
            transition={transition}
          />
        ))}
        {liquid > 0 && (
          <motion.g initial={false} animate={{ y: surfaceY - 6 }} transition={transition}>
            <path
              d="M-160 6 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V14 H-160 Z"
              fill={topColor}
              className={animateSurface ? "animate-[wave_2.4s_linear_infinite]" : undefined}
            />
          </motion.g>
        )}
        {animateSurface &&
          [38, 70, 98].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={BOTTOM - 8}
              r={3 + (i % 2)}
              fill="#fff"
              fillOpacity="0.55"
              className="animate-[bubble_2.6s_ease-in_infinite]"
              style={{ animationDelay: `${i * 0.8}s` }}
            />
          ))}
        {/* Glass shine */}
        <path
          d="M30 36 L44 190"
          stroke="#fff"
          strokeOpacity="0.55"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>

      <path d={CUP} fill="none" stroke="#2b1236" strokeWidth="3.5" strokeLinejoin="round" />
    </svg>
  );
}
