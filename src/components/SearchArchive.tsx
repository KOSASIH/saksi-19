import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import type { StoryListItem, WitnessSummary } from '../types';
import { ERA_OPTIONS, formatArchivalDate, looksLikeSecret, shortWallet } from '../types';

interface SearchArchiveProps {
  onOpenStory: (storyId: string) => void;
  onOpenWitness: (walletAddress: string) => void;
}

export function SearchArchive({ onOpenStory, onOpenWitness }: SearchArchiveProps) {
  const [query, setQuery] = useState('');
  const [era, setEra] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [stories, setStories] = useState<StoryListItem[]>([]);
  const [witnesses, setWitnesses] = useState<WitnessSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (qVal: string, eraVal: string, verifiedVal: boolean) => {
    if (looksLikeSecret(qVal)) {
      setError(
        'Blocked for your safety: never paste a passphrase or secret key into search.',
      );
      setQuery('');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set('q', qVal.trim());
      if (eraVal !== 'all') params.set('era', eraVal);
      if (verifiedVal) params.set('verifiedOnly', 'true');
      const resp = await fetch(`/api/search?${params.toString()}`);
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Search failed.');
      setStories(body.stories ?? []);
      setWitnesses(body.witnesses ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search archive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch(query, era, verifiedOnly);
  }, [era, verifiedOnly]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query, era, verifiedOnly);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
        <p className="text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
          Discovery &amp; Index
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)]">
          Search Stories &amp; Witnesses
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by story title, city, country, Pioneer name, or public wallet…"
              autoComplete="off"
              className="w-full pl-10 pr-4 py-3 text-sm bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent-pi)]"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            Search
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <select
            value={era}
            onChange={(e) => setEra(e.target.value)}
            aria-label="Filter by era"
            className="px-3 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-md"
          >
            <option value="all">All Eras</option>
            {ERA_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-[var(--ink-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="accent-[var(--accent-pi)]"
            />
            Verified Witnesses only
          </label>
        </div>

        {error && (
          <p className="flex items-center gap-1.5 text-xs text-red-700 dark:text-red-400">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
      </form>

      {loading ? (
        <p className="py-8 text-sm text-[var(--ink-muted)]">Searching archive…</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <section className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)] border-b border-[var(--border-hairline)] pb-2">
              Stories ({stories.length})
            </h2>
            {stories.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No matching stories found.</p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {stories.map((s) => (
                  <article key={s.id} className="py-4 space-y-1">
                    <button
                      type="button"
                      onClick={() => onOpenStory(s.id)}
                      className="font-display text-2xl font-semibold text-left text-[var(--ink-primary)] hover:text-[var(--accent-pi)] cursor-pointer"
                    >
                      {s.title}
                    </button>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {s.witnessName} &middot; {s.locationLabel} &middot; {s.eraTag} &middot;{' '}
                      {formatArchivalDate(s.createdAt)}
                    </p>
                    <p className="text-sm text-[var(--ink-secondary)] line-clamp-2 pt-1">
                      {s.body}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)] border-b border-[var(--border-hairline)] pb-2">
              Witnesses ({witnesses.length})
            </h2>
            {witnesses.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No matching Witnesses found.</p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {witnesses.map((w) => (
                  <article key={w.walletAddress} className="py-3.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => onOpenWitness(w.walletAddress)}
                      className="font-medium text-sm text-[var(--ink-primary)] hover:text-[var(--accent-pi)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{w.displayName}</span>
                      {w.verifiedAt && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                      )}
                    </button>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {w.city}, {w.country} &middot; {w.eraBadge} &middot;{' '}
                      <span className="font-mono">{shortWallet(w.walletAddress)}</span>
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
