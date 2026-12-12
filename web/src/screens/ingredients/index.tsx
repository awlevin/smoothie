import { Tabs } from "radix-ui";
import { client } from "@/api";
import type { IngredientKind } from "@/api/types";
import { formatCount } from "@/lib/format";
import { Screen } from "@/shell/screen";
import { ingredientColors } from "@/shell/use-glass";
import { totalPairs, useIngredientCounts, useStore } from "@/state/store";
import { Button, cn, LockIcon } from "@/ui";
import { BasePanel } from "./base-panel";
import { ChatsTab } from "./chats-tab";
import { PairPreview } from "./pair-preview";
import { PostsTab } from "./posts-tab";
import { SitesTab } from "./sites-tab";

const tabs: { id: IngredientKind; label: string }[] = [
  { id: "chats", label: "Chats" },
  { id: "posts", label: "Posts" },
  { id: "sites", label: "Sites" },
];

const comingSoon: Record<Exclude<IngredientKind, "chats">, string> = {
  posts:
    "Newsletters, blogs, and exports of your posts. Smoothie will cut them into passages and write a short brief for each.",
  sites: "Copy from sites you wrote, like a homepage or an about page.",
};

function ComingSoon({ kind }: { kind: Exclude<IngredientKind, "chats"> }) {
  return (
    <div className="flex flex-col gap-1 rounded-panel border-2 border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-semibold">Coming soon</p>
      <p className="mx-auto max-w-[52ch] text-ink-soft">{comingSoon[kind]}</p>
    </div>
  );
}

export function IngredientsScreen() {
  const tab = useStore((s) => s.ingredientTab);
  const setTab = useStore((s) => s.setIngredientTab);
  const goTo = useStore((s) => s.goTo);
  const counts = useIngredientCounts();
  const total = totalPairs(counts);

  return (
    <Screen
      title="Pick your ingredients"
      intro="Start from human writing, then add your own. Writing from more places gives it a rounder voice."
      footer={
        <>
          <p className="flex flex-1 items-start gap-2 text-sm text-ink-soft">
            <LockIcon className="mt-0.5 size-4 shrink-0" />
            <span>
              Your writing stays on this Mac for now. When you blend, it goes to Tinker to train
              your model. You'll see what they may do with it before you start.
            </span>
          </p>
          <Button size="lg" disabled={total === 0} onClick={() => goTo("blender")}>
            Continue
          </Button>
        </>
      }
    >
      <BasePanel />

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
              {client.ingredients.includes(t.id) && (
                <span className="text-sm font-medium text-ink-faint tabular-nums">
                  {formatCount(counts[t.id])}
                </span>
              )}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="chats" className="focus-visible:outline-none">
          <ChatsTab />
        </Tabs.Content>
        <Tabs.Content value="posts" className="focus-visible:outline-none">
          {client.ingredients.includes("posts") ? <PostsTab /> : <ComingSoon kind="posts" />}
        </Tabs.Content>
        <Tabs.Content value="sites" className="focus-visible:outline-none">
          {client.ingredients.includes("sites") ? <SitesTab /> : <ComingSoon kind="sites" />}
        </Tabs.Content>
      </Tabs.Root>

      <PairPreview />
    </Screen>
  );
}
