import { useState } from 'react';
import { ArrowRight, CheckCircle2, Search, AlertTriangle } from 'lucide-react';
import type { ArchiveOverview, Locale } from '../types';
import {
  eraLabel,
  formatArchivalDate,
  looksLikeSecret,
  readingMinutes,
  shortHash,
  storyLanguageLabel,
} from '../types';
import { COPY } from '../i18n';
import { ArchivalImage } from './ArchivalImage';

interface ArchiveHomeProps {
  overview: ArchiveOverview | null;
  loading: boolean;
  error: string | null;
  locale: Locale;
  dataSaver: boolean;
  onNavigateVerify: () => void;
  onNavigateStories: () => void;
  onNavigateLedger: () => void;
  onOpenStory: (storyId: string) => void;
  onOpenWitness: (walletAddress: string) => void;
}

export function ArchiveHome({
  overview,
  loading,
  error,
  locale,
  dataSaver,
  onNavigateVerify,
  onNavigateStories,
  onNavigateLedger,
  onOpenStory,
  onOpenWitness,
}: ArchiveHomeProps) {
  const [lookupInput, setLookupInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const t = COPY[locale];

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    if (looksLikeSecret(cleaned)) {
      setLookupError(
        'Blocked for your safety: never paste a passphrase or private secret key. Only public G... wallet addresses are accepted.',
      );
      setLookupInput('');
      return;
    }
    if (!/^G[A-Z2-7]{55}$/.test(cleaned)) {
      setLookupError(
        'Enter a valid 56-character Pi public wallet address starting with G.',
      );
      return;
    }
    setLookupError(null);
    onOpenWitness(cleaned);
  };

  const leadStory = overview?.featuredStories[0];
  const secondaryStories = overview?.featuredStories.slice(1, 3) ?? [];
  const compactStories = overview?.featuredStories.slice(3, 6) ?? [];

  return (
    <div className="space-y-16 lg:space-y-24 pb-20">
      {/* Exhibition Hero Split — balanced 2 columns */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs tracking-[0.16em] uppercase text-[var(--accent-pi)] font-medium">
              {t.heroKicker}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-semibold leading-[1.06] tracking-tight text-[var(--ink-primary)] headline-balance">
              {t.heroTitle}
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-[var(--ink-secondary)] max-w-xl">
              {t.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onNavigateVerify}
                className="px-6 py-3 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] font-medium text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
              >
                {t.heroPrimaryCta}
              </button>
              <button
                type="button"
                onClick={onNavigateStories}
                className="px-6 py-3 rounded-md border border-[var(--border-strong)] text-[var(--ink-primary)] font-medium text-sm hover:bg-[var(--bg-surface)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
              >
                {t.heroSecondaryCta}
              </button>
            </div>
            <p className="text-xs text-[var(--ink-muted)] pt-2">
              Independent of Pi Ecosystem &middot; Proof-of-wallet via on-chain memo &middot; SHA-256 history
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-[280px] sm:h-[360px] lg:h-full lg:min-h-[430px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <ArchivalImage
                src="/src/assets/images/archive_hero_ledger_1798632156108.jpg"
                alt="Open linen-bound archival chronicle ledger beside an antique brass compass and smartphone"
                dataSaver={dataSaver}
                fallbackLabel="SAKSI·19 Eternal Archive Ledger"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column tabular archival ledger strip below hero */}
        <div className="mt-10 pt-6 border-t border-b border-[var(--border-hairline)] pb-6 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <div>
            <p className="text-xs text-[var(--ink-muted)] tracking-wider uppercase">
              Witnesses Recorded
            </p>
            <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-[var(--ink-primary)]">
              {loading ? '—' : overview?.stats.witnessCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--ink-muted)] tracking-wider uppercase">
              Stories Preserved
            </p>
            <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-[var(--ink-primary)]">
              {loading ? '—' : overview?.stats.storyCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--ink-muted)] tracking-wider uppercase">
              Countries Represented
            </p>
            <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-[var(--ink-primary)]">
              {loading ? '—' : overview?.stats.countryCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--ink-muted)] tracking-wider uppercase">
              Latest Merkle Root
            </p>
            <button
              type="button"
              onClick={onNavigateLedger}
              className="mt-2 font-mono text-xs sm:text-sm text-[var(--accent-pi)] hover:underline cursor-pointer tabular-nums text-left break-all"
            >
              {overview?.latestMerkleRoot
                ? shortHash(overview.latestMerkleRoot.rootHash)
                : 'Unsealed'}
            </button>
          </div>
        </div>
      </section>

      {/* Read-only Public Pi Wallet Lookup */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1 max-w-md">
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              {t.readOnlyLookupTitle}
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">
              Public addresses begin with <span className="font-mono">G</span> (56 characters). Never enter a 24-word recovery phrase.
            </p>
          </div>
          <form onSubmit={handleLookup} className="flex-1 max-w-xl space-y-2">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(e) => {
                    setLookupInput(e.target.value);
                    if (lookupError) setLookupError(null);
                  }}
                  placeholder={t.readOnlyLookupPlaceholder}
                  aria-label="Public Pi wallet address"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent-pi)]"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] text-sm font-medium whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
              >
                {t.lookupButton}
              </button>
            </div>
            {lookupError && (
              <p className="flex items-start gap-1.5 text-xs text-red-700 dark:text-red-400">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{lookupError}</span>
              </p>
            )}
          </form>
        </div>
      </section>

      {error && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-red-300 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-4 text-sm text-red-800 dark:text-red-300">
            {error}
          </div>
        </section>
      )}

      {/* Editorial Front-Page 3-Tier Featured Stories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <p className="text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
              Curated Chronicle
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] mt-1">
              Featured Pioneer Memories
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateStories}
            className="text-sm font-medium text-[var(--accent-pi)] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            All Stories
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {loading && !overview ? (
          <div className="py-16 text-center text-sm text-[var(--ink-muted)]">
            Opening the archive ledger…
          </div>
        ) : leadStory ? (
          <div className="space-y-12">
            {/* Tier 1: Lead Story */}
            <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-h-[280px] max-h-[430px]">
                <button
                  type="button"
                  onClick={() => onOpenStory(leadStory.id)}
                  className="block w-full h-full cursor-pointer text-left"
                >
                  <ArchivalImage
                    src={leadStory.coverImage}
                    alt={leadStory.title}
                    dataSaver={dataSaver}
                    fallbackLabel={leadStory.locationLabel}
                    className="w-full h-full object-cover"
                  />
                </button>
              </div>
              <div className="lg:col-span-5 flex flex-col justify-center space-y-4">
                <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[var(--accent-pi)] font-medium">{eraLabel(leadStory.eraTag)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{storyLanguageLabel(leadStory.language)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{leadStory.locationLabel}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{readingMinutes(leadStory.body)} min read</span>
                </div>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[var(--ink-primary)] headline-balance">
                  <button
                    type="button"
                    onClick={() => onOpenStory(leadStory.id)}
                    className="text-left hover:text-[var(--accent-pi)] transition-colors cursor-pointer"
                  >
                    {leadStory.title}
                  </button>
                </h3>
                <p className="text-[15px] leading-relaxed text-[var(--ink-secondary)] line-clamp-4">
                  {leadStory.body}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)] border-t border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => onOpenWitness(leadStory.walletAddress)}
                    className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-pi)] cursor-pointer"
                  >
                    {leadStory.witnessName}
                  </button>
                  {leadStory.verifiedAt && (
                    <span className="inline-flex items-center gap-1 text-[var(--accent-gold)]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.verifiedLabel}
                    </span>
                  )}
                  <span aria-hidden="true">&middot;</span>
                  <span className="font-mono tabular-nums">
                    SHA-256 {shortHash(leadStory.latestHash)}
                  </span>
                </div>
              </div>
            </article>

            {/* Tier 2: Secondary Illustrated Features */}
            {secondaryStories.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-8 border-t border-[var(--border-hairline)]">
                {secondaryStories.map((story) => (
                  <article key={story.id} className="flex flex-col space-y-4">
                    <div className="aspect-[4/3] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <button
                        type="button"
                        onClick={() => onOpenStory(story.id)}
                        className="block w-full h-full cursor-pointer"
                      >
                        <ArchivalImage
                          src={story.coverImage}
                          alt={story.title}
                          dataSaver={dataSaver}
                          fallbackLabel={story.locationLabel}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-2">
                      <span>{eraLabel(story.eraTag)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{storyLanguageLabel(story.language)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{story.locationLabel}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{formatArchivalDate(story.createdAt)}</span>
                    </div>
                    <h3 className="font-display text-2xl font-semibold leading-snug text-[var(--ink-primary)]">
                      <button
                        type="button"
                        onClick={() => onOpenStory(story.id)}
                        className="text-left hover:text-[var(--accent-pi)] transition-colors cursor-pointer"
                      >
                        {story.title}
                      </button>
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--ink-secondary)] line-clamp-3">
                      {story.body}
                    </p>
                    <div className="text-xs text-[var(--ink-muted)] flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenWitness(story.walletAddress)}
                        className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-pi)] cursor-pointer"
                      >
                        {story.witnessName}
                      </button>
                      <span aria-hidden="true">&middot;</span>
                      <span>v{story.currentVersion}</span>
                      {story.isSeededExample && (
                        <>
                          <span aria-hidden="true">&middot;</span>
                          <span>{t.exemplarNote}</span>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Tier 3: Compact Text-Led Archive Rows */}
            {compactStories.length > 0 && (
              <div className="pt-4 border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                {compactStories.map((story) => (
                  <article
                    key={story.id}
                    className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-baseline"
                  >
                    <div className="md:col-span-3 text-xs text-[var(--ink-muted)] tabular-nums">
                      <span>{story.eraTag}</span>
                      <span aria-hidden="true"> / </span>
                      <span>{formatArchivalDate(story.createdAt)}</span>
                    </div>
                    <div className="md:col-span-6 space-y-1">
                      <h4 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                        <button
                          type="button"
                          onClick={() => onOpenStory(story.id)}
                          className="text-left hover:text-[var(--accent-pi)] transition-colors cursor-pointer"
                        >
                          {story.title}
                        </button>
                      </h4>
                      <p className="text-xs text-[var(--ink-muted)]">
                        <button
                          type="button"
                          onClick={() => onOpenWitness(story.walletAddress)}
                          className="hover:text-[var(--accent-pi)] cursor-pointer"
                        >
                          {story.witnessName}
                        </button>{' '}
                        &middot; {story.locationLabel}
                      </p>
                    </div>
                    <div className="md:col-span-3 md:text-right font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                      {shortHash(story.latestHash)}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="py-12 text-center border border-dashed border-[var(--border-strong)] p-8 space-y-3">
            <p className="font-display text-2xl text-[var(--ink-primary)]">
              The ledger awaits its first Witness.
            </p>
            <p className="text-sm text-[var(--ink-secondary)]">
              Verify your public Pi wallet via memo transaction to publish the opening chronicle.
            </p>
          </div>
        )}
      </section>

      {/* Akta Pioneer Certificate Feature Band */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 aspect-square lg:aspect-auto overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)]">
            <ArchivalImage
              src="/src/assets/images/certificate_seal_paper_1798632156977.jpg"
              alt="Embossed antique gold circular geometric seal pressed into handmade ivory cotton rag paper"
              dataSaver={dataSaver}
              fallbackLabel="Akta Pioneer Embossed Seal"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-5">
            <p className="text-xs tracking-[0.14em] uppercase text-[var(--accent-gold)] font-medium">
              Akta Pioneer · Birth Certificate
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] headline-balance">
              A document worth framing, anchored to a verifiable hash.
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)] max-w-xl">
              Every verified wallet receives a server-rendered archival certificate carrying its era badge, mining start date, SHA-256 fingerprint, and a scannable QR code pointing directly to its public Witness record. Export as vector SVG, high-resolution PNG, or print directly on A4 paper.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              {leadStory && (
                <button
                  type="button"
                  onClick={() => onOpenWitness(leadStory.walletAddress)}
                  className="px-5 py-2.5 rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] text-sm font-medium cursor-pointer hover:opacity-90 transition-opacity"
                >
                  Inspect Sample Certificate
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateLedger}
                className="text-sm font-medium text-[var(--accent-pi)] hover:underline cursor-pointer"
              >
                Open Transparency Ledger
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
