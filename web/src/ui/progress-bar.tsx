import { motion, useReducedMotion } from "motion/react";
import { cn } from "./cn";

export interface ProgressBarProps {
  /** 0..1 */
  value: number;
  label: string;
  active?: boolean;
  className?: string;
}

export function ProgressBar({ value, label, active = false, className }: ProgressBarProps) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 1000) / 10;
  const reduceMotion = useReducedMotion();
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("h-5 overflow-hidden rounded-full bg-wash p-1", className)}
    >
      {/* Motion, not a CSS transition: frequent updates keep restarting a CSS transition
          from its old start value, so the bar can look stuck. */}
      <motion.div
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.5, ease: "easeOut" }}
        className={cn("h-full min-w-3 rounded-full bg-mango", active && "animate-stripes")}
        style={{
          backgroundImage: active
            ? "repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.28) 0 7px, transparent 7px 14px)"
            : undefined,
          backgroundSize: "28px 28px",
        }}
      />
    </div>
  );
}
