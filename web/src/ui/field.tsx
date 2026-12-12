import type { InputHTMLAttributes, ReactNode } from "react";
import { useId } from "react";
import { cn } from "./cn";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export function TextField({
  label,
  hint,
  leading,
  trailing,
  className,
  id,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={inputId} className="text-sm font-semibold">
          {label}
        </label>
      )}
      <div className="flex h-11 items-center gap-2 rounded-field bg-surface px-3.5 ring-1 ring-inset ring-line-strong transition-shadow focus-within:ring-2 focus-within:ring-ink">
        {leading && <span className="flex text-ink-faint">{leading}</span>}
        <input
          id={inputId}
          aria-describedby={hint ? hintId : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-faint focus-visible:outline-none"
          {...rest}
        />
        {trailing}
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-ink-soft">
          {hint}
        </p>
      )}
    </div>
  );
}
