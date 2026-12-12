import { useState } from "react";
import type { SiteSource } from "@/api/types";
import { formatCount } from "@/lib/format";
import { longformPairs } from "@/mock/data";
import { useStore } from "@/state/store";
import { Button, CloseIcon, cn, LinkIcon, PlusIcon, TextField } from "@/ui";

function Status({ site }: { site: SiteSource }) {
  if (site.status === "fetching")
    return <span className="text-sm text-ink-soft motion-safe:animate-pulse">Reading pages…</span>;
  if (site.status === "blocked")
    return (
      <span className="text-sm text-berry-deep">The site asks bots not to read it. Skipped.</span>
    );
  return (
    <span className="text-sm text-ink-soft">
      {site.pages} pages, {formatCount(site.words)} words
    </span>
  );
}

export function SitesTab() {
  const siteList = useStore((s) => s.sites);
  const addSite = useStore((s) => s.addSite);
  const removeSite = useStore((s) => s.removeSite);
  const [url, setUrl] = useState("");

  return (
    <section className="flex flex-col gap-4">
      <p className="max-w-[60ch] text-ink-soft">
        Add sites whose copy you wish you'd written. Smoothie reads only the pages you list, follows
        each site's robots.txt, and keeps the copy on this Mac.
      </p>

      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          addSite(url);
          setUrl("");
        }}
      >
        <TextField
          aria-label="Site address"
          placeholder="Paste a site or a page address"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          leading={<LinkIcon className="size-4" />}
          className="flex-1"
        />
        <Button
          type="submit"
          size="lg"
          icon={<PlusIcon className="size-4" />}
          disabled={!url.trim()}
          className="h-11"
        >
          Add site
        </Button>
      </form>

      {siteList.length > 0 ? (
        <ul className="divide-y divide-line overflow-hidden rounded-panel bg-surface ring-1 ring-line">
          {siteList.map((site) => (
            <li key={site.id} className="flex items-center gap-4 px-5 py-3.5">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full",
                  site.status === "blocked"
                    ? "bg-wash text-ink-faint"
                    : "bg-kiwi-wash text-kiwi-deep",
                )}
              >
                <LinkIcon className="size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={cn(
                    "truncate font-semibold",
                    site.status === "blocked" && "text-ink-soft",
                  )}
                >
                  {site.url}
                </span>
                <Status site={site} />
              </span>
              {site.status === "ready" && (
                <span className="hidden text-xs text-ink-soft sm:block">
                  {formatCount(longformPairs(site.words))} pairs
                </span>
              )}
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Remove ${site.url}`}
                onClick={() => removeSite(site.id)}
                className="size-8 px-0"
              >
                <CloseIcon className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-panel border-2 border-dashed border-line-strong px-6 py-10 text-center text-ink-soft">
          No sites yet. Paste an address above to add one.
        </p>
      )}
    </section>
  );
}
