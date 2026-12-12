import { Tabs } from "radix-ui";
import type { IngredientKind } from "@/api/types";
import { formatCount } from "@/lib/format";
import { Screen } from "@/shell/screen";
import { ingredientColors } from "@/shell/use-glass";
import { useIngredientCounts, useStore } from "@/state/store";
import { Button, cn, LockIcon } from "@/ui";
import { ChatsTab } from "./chats-tab";
import { PairPreview } from "./pair-preview";
import { PostsTab } from "./posts-tab";
import { SitesTab } from "./sites-tab";

const tabs: { id: IngredientKind; label: string }[] = [
  { id: "chats", label: "Chats" },
  { id: "posts", label: "Posts" },
  { id: "sites", label: "Sites" },
];

export function IngredientsScreen() {
  const tab = useStore((s) => s.ingredientTab);
  const setTab = useStore((s) => s.setIngredientTab);
  const goTo = useStore((s) => s.goTo);
  const counts = useIngredientCounts();
  const total = counts.chats + counts.posts + counts.sites;

  return (
    <Screen
      title="Pick your ingredients"
      intro="Choose writing that sounds like you on a good day. Smoothie learns your voice from it."
      footer={
        <>
          <p className="flex flex-1 items-start gap-2 text-sm text-ink-soft">
            <LockIcon className="mt-0.5 size-4 shrink-0" />
            <span>
              Your writing stays on this Mac for now. When you blend, it goes to the model you pick
              next, and that provider's terms decide what they may do with it.
            </span>
          </p>
          <Button size="lg" disabled={total === 0} onClick={() => goTo("blender")}>
            Continue
          </Button>
        </>
      }
    >
      <Tabs.Root
        value={tab}
        onValueChange={(v) => setTab(v as IngredientKind)}
        className="flex flex-col gap-6"
      >
        <Tabs.List
          aria-label="Ingredients"
          className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-wash p-1"
        >
          {tabs.map((t) => (
            <Tabs.Trigger
              key={t.id}
              value={t.id}
              className={cn(
                "flex h-10 items-center gap-2.5 rounded-full px-4 text-base font-semibold text-ink-soft transition-colors",
                "hover:text-ink data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-float",
              )}
            >
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: ingredientColors[t.id] }}
              />
              {t.label}
              <span className="text-sm font-medium text-ink-faint tabular-nums">
                {formatCount(counts[t.id])}
              </span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="chats" className="focus-visible:outline-none">
          <ChatsTab />
        </Tabs.Content>
        <Tabs.Content value="posts" className="focus-visible:outline-none">
          <PostsTab />
        </Tabs.Content>
        <Tabs.Content value="sites" className="focus-visible:outline-none">
          <SitesTab />
        </Tabs.Content>
      </Tabs.Root>

      <PairPreview />
    </Screen>
  );
}
