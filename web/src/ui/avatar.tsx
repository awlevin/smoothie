import { cn } from "./cn";
import { PersonIcon } from "./icons";

export interface AvatarProps {
  name: string;
  /** Group chats show a stacked look. */
  group?: boolean;
  className?: string;
}

const tints: [string, ...string[]] = [
  "bg-berry-wash text-berry-deep",
  "bg-mango-wash text-mango-deep",
  "bg-kiwi-wash text-kiwi-deep",
  "bg-wash text-ink",
];

function initials(name: string): string | null {
  // Unknown numbers get a person glyph, not digits.
  if (/^[+\d(]/.test(name.trim())) return null;
  const letters = name
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase());
  return letters.join("") || null;
}

function tintFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return tints[h % tints.length] ?? tints[0];
}

export function Avatar({ name, group = false, className }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
        tintFor(name),
        group && "ring-2 ring-surface outline-2 outline-offset-1 outline-line",
        className,
      )}
    >
      {initials(name) ?? <PersonIcon className="size-4" />}
    </span>
  );
}
