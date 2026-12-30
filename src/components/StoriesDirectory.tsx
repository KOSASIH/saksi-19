import { useEffect, useState } from 'react';
import { CheckCircle2, PenLine } from 'lucide-react';
import type { StoryListItem } from '../types';
import {
  ERA_OPTIONS,
  eraLabel,
  formatArchivalDate,
  readingMinutes,
  shortHash,
  storyLanguageLabel,
} from '../types';
import { ArchivalImage } from './ArchivalImage';

interface StoriesDirectoryProps {
  dataSaver: boolean;
  onOpenStory: (storyId: string) => void;
  onOpenWitness: (walletAddress: string) => void;
  onNavigateVerify: () => void;
}

export function StoriesDirectory({
  dataSaver,
  onOpenStory,
  onOpenWitness,
  onNavigateVerify,
}: StoriesDirectoryProps) {
  const [stories, setStories] = useState<StoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eraFilter, setEraFilter] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (eraFilter !== 'all') params.set('era', eraFilter);
        if (verifiedOnly) params.set('verifiedOnly', 'true');
        const resp = await fetch(`/api/stories?${params.toString()}`);
        if (!resp.ok) throw new Error('Unable to load stories.');
        const data = (await resp.json()) as { stories: StoryListItem[] };
        setStories(data.stories);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Load failed.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [eraFilter, verifiedOnly]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-1">
          <p className="text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
            Living Story Archive
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)]">
            Voices Across the Eras
          </h1>
        </div>
        <button
          type="button"
          onClick={onNavigateVerify}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
        >
          <PenLine className="w-4 h-4" aria-hidden="true" />
          Write a Story
        </button>
      </div>

      {/* Interactive Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-md">
          <button
            type="button"
            onClick={() => setEraFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer ${
              eraFilter === 'all'
                ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            All Eras
          </button>
          {ERA_OPTIONS.map((era) => (
            <button
              key={era}
              type="button"
              onClick={() => setEraFilter(era)}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer ${
                eraFilter === era
                  ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {era}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="rounded border-[var(--border-strong)] accent-[var(--accent-pi)]"
          />
          Verified Witnesses only
        </label>
      </div>

      {error && (
        <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-[var(--ink-muted)]">Loading stories…</p>
      ) : stories.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[var(--border-strong)] space-y-2">
          <p className="font-display text-2xl text-[var(--ink-primary)]">
            No stories match this filter yet.
          </p>
          <p className="text-sm text-[var(--ink-secondary)]">
            Choose another era or publish the first testimony for this period.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {stories.map((story) => (
            <article key={story.id} className="flex flex-col space-y-3 border-b border-[var(--border-hairline)] pb-6">
              {story.coverImage && (
                <button
                  type="button"
                  onClick={() => onOpenStory(story.id)}
                  className="aspect-[4/3] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
                >
                  <ArchivalImage
                    src={story.coverImage}
                    alt={story.title}
                    dataSaver={dataSaver}
                    fallbackLabel={story.locationLabel}
                    className="w-full h-full object-cover"
                  />
                </button>
              )}
              <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-1.5">
                <span className="text-[var(--accent-pi)]">{eraLabel(story.eraTag)}</span>
                <span aria-hidden="true">&middot;</span>
                <span>{storyLanguageLabel(story.language)}</span>
                <span aria-hidden="true">&middot;</span>
                <span>{formatArchivalDate(story.createdAt)}</span>
                <span aria-hidden="true">&middot;</span>
                <span>{readingMinutes(story.body)} min</span>
              </div>
              <h2 className="font-display text-2xl font-semibold leading-snug text-[var(--ink-primary)]">
                <button
                  type="button"
                  onClick={() => onOpenStory(story.id)}
                  className="text-left hover:text-[var(--accent-pi)] transition-colors cursor-pointer"
                >
                  {story.title}
                </button>
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)] line-clamp-3 flex-1">
                {story.body}
              </p>
              <div className="pt-2 text-xs text-[var(--ink-muted)] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenWitness(story.walletAddress)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--ink-primary)] hover:text-[var(--accent-pi)] cursor-pointer"
                >
                  {story.witnessName}
                  {story.verifiedAt && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                  )}
                </button>
                <span className="font-mono text-[11px] tabular-nums">
                  v{story.currentVersion} · {shortHash(story.latestHash)}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
