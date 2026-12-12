import { useState } from "react";
import { formatCount } from "@/lib/format";
import { chatPairs, chats } from "@/mock/data";
import { useStore } from "@/state/store";
import { Avatar, Checkbox, CheckIcon, cn, SearchIcon, TextField } from "@/ui";

export function ChatsTab() {
  const selected = useStore((s) => s.selectedChats);
  const toggle = useStore((s) => s.toggleChat);
  const [query, setQuery] = useState("");
  const visible = chats.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[56ch] text-ink-soft">
          Pick the chats where you're most yourself. Your texts become the answers it learns.
          Everyone else's are only context.
        </p>
        <p className="flex shrink-0 items-center gap-1.5 rounded-full bg-kiwi-wash px-3 py-1 text-sm font-semibold text-kiwi-deep">
          <CheckIcon className="size-3.5" />
          Messages access is on
        </p>
      </div>

      <div className="overflow-hidden rounded-panel bg-surface ring-1 ring-line">
        <div className="border-b border-line p-3">
          <TextField
            aria-label="Search chats"
            placeholder="Search chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            leading={<SearchIcon className="size-4" />}
          />
        </div>
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
          {visible.map((chat) => {
            const on = selected.has(chat.id);
            const tiny = chat.youSent < 50;
            return (
              <li key={chat.id}>
                <label
                  htmlFor={`chat-${chat.id}`}
                  className={cn(
                    "flex cursor-pointer items-center gap-4 px-5 py-3 transition-colors hover:bg-yogurt",
                    on && "bg-berry-wash/40",
                  )}
                >
                  <Checkbox
                    id={`chat-${chat.id}`}
                    checked={on}
                    onCheckedChange={(v) => toggle(chat.id, v)}
                    label={chat.name}
                  />
                  <Avatar name={chat.name} group={chat.others > 1} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{chat.name}</span>
                    <span className="text-sm text-ink-soft">
                      {chat.others > 1 ? `You and ${chat.others} others` : "Just the two of you"}
                    </span>
                  </span>
                  <span className="hidden w-32 flex-col items-end text-right sm:flex">
                    <span className="text-sm font-semibold tabular-nums">
                      {formatCount(chat.youSent)} sent
                    </span>
                    <span className="text-xs text-ink-soft">
                      {tiny ? "Too few to help" : `${formatCount(chatPairs(chat))} pairs`}
                    </span>
                  </span>
                  <span className="hidden w-20 text-right text-sm text-ink-soft md:block">
                    {chat.lastActive}
                  </span>
                </label>
              </li>
            );
          })}
          {visible.length === 0 && (
            <li className="px-5 py-10 text-center text-ink-soft">
              No chats match "{query}". Try a name or part of one.
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
