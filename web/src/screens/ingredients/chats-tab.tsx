import { useState } from "react";
import { CHAT_PAIR_BUDGET } from "@/api";
import type { Chat } from "@/api/types";
import { formatCount, formatLastActive } from "@/lib/format";
import { useStore } from "@/state/store";
import { Avatar, Checkbox, CheckIcon, cn, LockIcon, SearchIcon, TextField } from "@/ui";

/** Below this, a chat adds noise more than voice. */
const FEW_PAIRS = 20;

function NoAccess({ error }: { error: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-panel bg-mango-wash p-6">
      <h3 className="flex items-center gap-2 text-lg font-bold">
        <LockIcon className="size-5 text-mango-deep" />
        Smoothie can't read Messages yet
      </h3>
      <p className="max-w-[64ch]">
        Open System Settings, then Privacy &amp; Security, then Full Disk Access. Turn it on for the
        app you ran Smoothie from, like Terminal. Then quit that app, open it again, and restart
        Smoothie.
      </p>
      <p className="text-sm text-ink-soft">{error}</p>
    </div>
  );
}

/** The line under a chat's name: who's in a group, or how to reach the person. */
function chatDetail(chat: Chat): string {
  if (chat.others > 1) return `You and ${chat.others} others`;
  if (chat.handle && chat.handle !== chat.name) return chat.handle;
  return "Just the two of you";
}

export function ChatsTab() {
  const pantry = useStore((s) => s.pantry);
  const selected = useStore((s) => s.selectedChats);
  const toggle = useStore((s) => s.toggleChat);
  const [query, setQuery] = useState("");

  if (pantry.status === "ready" && pantry.chatsError) return <NoAccess error={pantry.chatsError} />;
  const chats = pantry.status === "ready" ? pantry.chats : [];
  const picked = chats.filter((c) => selected.has(c.id)).reduce((n, c) => n + c.pairs, 0);
  const q = query.trim().toLowerCase();
  const visible = chats.filter(
    (c) => c.name.toLowerCase().includes(q) || (c.handle?.toLowerCase().includes(q) ?? false),
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[56ch] text-ink-soft">
          {chats.some((c) => c.suggested)
            ? "We checked the chats you've written in most this year. Change any you like."
            : "Pick the chats where you're most yourself."}{" "}
          Your texts become the answers it learns. Everyone else's are only context.
        </p>
        {pantry.status === "ready" && (
          <p className="flex shrink-0 items-center gap-1.5 rounded-full bg-kiwi-wash px-3 py-1 text-sm font-semibold text-kiwi-deep">
            <CheckIcon className="size-3.5" />
            Messages access is on
          </p>
        )}
      </div>

      {picked > CHAT_PAIR_BUDGET && (
        <p className="text-sm text-ink-soft">
          You picked {formatCount(picked)} pairs. Smoothie learns from the newest{" "}
          {formatCount(CHAT_PAIR_BUDGET)}, shared evenly across these chats, so the blend stays
          quick and your voice doesn't drown out the base.
        </p>
      )}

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
            const tiny = chat.pairs < FEW_PAIRS;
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
                    <span className="text-sm text-ink-soft">{chatDetail(chat)}</span>
                  </span>
                  <span className="hidden w-32 flex-col items-end text-right sm:flex">
                    <span className="text-sm font-semibold tabular-nums">
                      {formatCount(chat.youSent)} sent
                    </span>
                    <span className="text-xs text-ink-soft">
                      {tiny
                        ? "Too few to help"
                        : `${formatCount(chat.pairs)} ${chat.pairs === 1 ? "pair" : "pairs"}`}
                    </span>
                  </span>
                  <span className="hidden w-20 text-right text-sm text-ink-soft md:block">
                    {formatLastActive(chat.lastActive)}
                  </span>
                </label>
              </li>
            );
          })}
          {pantry.status === "loading" && (
            <li className="px-5 py-10 text-center text-ink-soft" role="status">
              Reading your chats…
            </li>
          )}
          {pantry.status === "failed" && (
            <li className="px-5 py-10 text-center text-ink-soft">
              Couldn't reach the Smoothie engine. {pantry.error}
            </li>
          )}
          {pantry.status === "ready" && chats.length === 0 && (
            <li className="px-5 py-10 text-center text-ink-soft">
              No chats with enough of your messages to learn from.
            </li>
          )}
          {chats.length > 0 && visible.length === 0 && (
            <li className="px-5 py-10 text-center text-ink-soft">
              No chats match "{query}". Try a name or part of one.
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
