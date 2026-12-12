import { Checkbox as RadixCheckbox } from "radix-ui";
import { cn } from "./cn";
import { CheckIcon } from "./icons";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  id?: string;
  className?: string;
}

/** A square check. `label` is for screen readers; the row supplies the visible text. */
export function Checkbox({ checked, onCheckedChange, label, id, className }: CheckboxProps) {
  return (
    <RadixCheckbox.Root
      id={id}
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value === true)}
      aria-label={label}
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-md ring-1 ring-inset transition-colors",
        checked ? "bg-ink text-yogurt ring-ink" : "bg-surface ring-line-strong hover:ring-ink",
        className,
      )}
    >
      <RadixCheckbox.Indicator>
        <CheckIcon className="size-3.5" />
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  );
}
