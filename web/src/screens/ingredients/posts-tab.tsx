import { formatCount } from "@/lib/format";
import { longformPairs, posts } from "@/mock/data";
import { useStore } from "@/state/store";
import { Button, Checkbox, FileIcon, LinkIcon, PlusIcon, TextField } from "@/ui";

export function PostsTab() {
  const selected = useStore((s) => s.selectedPosts);
  const toggle = useStore((s) => s.togglePost);

  return (
    <section className="flex flex-col gap-4">
      <p className="max-w-[60ch] text-ink-soft">
        Add things you've written for other people: newsletters, blog posts, launch notes. Smoothie
        writes a short brief for each passage, then learns to write your version from the brief.
      </p>

      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <div className="flex flex-col items-center justify-center gap-3 rounded-panel border-2 border-dashed border-line-strong bg-surface/60 px-6 py-8 text-center">
          <FileIcon className="size-7 text-ink-faint" />
          <p className="font-semibold">Drop files here</p>
          <p className="text-sm text-ink-soft">Markdown, text, HTML, or a newsletter export</p>
          <Button variant="secondary" size="sm">
            Choose files
          </Button>
        </div>
        <form
          className="flex flex-col justify-center gap-3 rounded-panel bg-surface p-6 ring-1 ring-line"
          onSubmit={(e) => e.preventDefault()}
        >
          <TextField
            label="Newsletter or blog feed"
            placeholder="yourname.substack.com"
            leading={<LinkIcon className="size-4" />}
            hint="We read the public feed and pull in every post."
          />
          <Button
            type="submit"
            variant="secondary"
            icon={<PlusIcon className="size-4" />}
            className="self-start"
          >
            Add feed
          </Button>
        </form>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-panel bg-surface ring-1 ring-line">
        {posts.map((post) => (
          <li key={post.id}>
            <label
              htmlFor={`post-${post.id}`}
              className="flex cursor-pointer items-center gap-4 px-5 py-3.5 hover:bg-yogurt"
            >
              <Checkbox
                id={`post-${post.id}`}
                checked={selected.has(post.id)}
                onCheckedChange={(v) => toggle(post.id, v)}
                label={post.title}
              />
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mango-wash text-mango-deep">
                {post.kind === "feed" ? (
                  <LinkIcon className="size-4" />
                ) : (
                  <FileIcon className="size-4" />
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{post.title}</span>
                <span className="text-sm text-ink-soft">
                  {post.kind === "feed" ? `${post.detail}, ${post.pieces} posts` : post.detail}
                </span>
              </span>
              <span className="flex flex-col items-end text-right">
                <span className="text-sm font-semibold tabular-nums">
                  {formatCount(post.words)} words
                </span>
                <span className="text-xs text-ink-soft">
                  {formatCount(longformPairs(post.words))} pairs
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
