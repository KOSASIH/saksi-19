import { useEffect, useState } from 'react';
import type { GlobalMilestoneRecord, Locale } from '../types';
import { ERA_OPTIONS, eraLabel } from '../types';
import { COPY } from '../i18n';

interface EraTimelineProps {
  locale: Locale;
}

const ERA_DESCRIPTIONS: Record<string, { en: string; id: string }> = {
  'Founder Era 2019': {
    en: 'Assigned to Witnesses who started mining in 2019.',
    id: 'Diberikan kepada Saksi yang mulai menambang pada 2019.',
  },
  'Pioneer Era 2020-2021': {
    en: 'Assigned to Witnesses who began during 2020–2021.',
    id: 'Diberikan kepada Saksi yang bergabung selama 2020–2021.',
  },
  'Expansion Era 2022-2023': {
    en: 'Assigned to Witnesses who joined in 2022–2023.',
    id: 'Diberikan kepada Saksi yang bergabung pada 2022–2023.',
  },
  'Migration Era 2024-2025': {
    en: 'Assigned to Witnesses who joined in 2024–2025.',
    id: 'Diberikan kepada Saksi yang bergabung pada 2024–2025.',
  },
  'Open Network Era 2026+': {
    en: 'Assigned to Witnesses starting in 2026 and beyond.',
    id: 'Diberikan kepada Saksi mulai tahun 2026 ke atas.',
  },
};

export function EraTimeline({ locale }: EraTimelineProps) {
  const t = COPY[locale];
  const [milestones, setMilestones] = useState<GlobalMilestoneRecord[]>([]);
  const [eraFilter, setEraFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch('/api/timeline');
        if (!resp.ok) throw new Error('Unable to load global timeline.');
        const data = (await resp.json()) as { milestones: GlobalMilestoneRecord[] };
        setMilestones(data.milestones);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Load failed.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const filtered =
    eraFilter === 'all'
      ? milestones
      : milestones.filter((m) => eraLabel(m.eraTag) === eraFilter);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2 max-w-3xl">
        <p className="text-xs tracking-[0.14em] uppercase text-[var(--accent-pi)] font-medium">
          {t.timelineKicker}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)] headline-balance">
          {t.timelineTitle}
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
          {t.timelineSubtitle}
        </p>
      </div>

      {/* Auto-assigned Era Badge Reference */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 border-b border-[var(--border-hairline)] pb-8">
        {ERA_OPTIONS.map((era) => {
          const active = eraFilter === era;
          return (
            <button
              key={era}
              type="button"
              onClick={() => setEraFilter(active ? 'all' : era)}
              className={`text-left p-4 border transition-colors cursor-pointer space-y-1.5 ${
                active
                  ? 'border-[var(--accent-pi)] bg-[var(--bg-surface)]'
                  : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
              }`}
            >
              <p className="text-xs font-medium text-[var(--accent-pi)]">{era}</p>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                {ERA_DESCRIPTIONS[era]?.[locale]}
              </p>
            </button>
          );
        })}
      </section>

      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}

      {loading ? (
        <p className="py-12 text-center text-sm text-[var(--ink-muted)]">
          Loading archival chronicle…
        </p>
      ) : (
        <ol className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
          {filtered.map((m) => (
            <li
              key={m.id}
              className="py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline"
            >
              <div className="md:col-span-3 space-y-1">
                <p className="font-display text-3xl font-semibold text-[var(--ink-primary)] tabular-nums">
                  {m.year}
                </p>
                <p className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                  {m.date}
                </p>
                <p className="text-xs text-[var(--accent-gold)] uppercase tracking-wider">
                  {m.category}
                </p>
              </div>
              <div className="md:col-span-9 space-y-2">
                <p className="text-xs text-[var(--accent-pi)] font-medium">
                  {eraLabel(m.eraTag)}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]">
                  {locale === 'id' ? m.titleId : m.titleEn}
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-2xl">
                  {locale === 'id' ? m.descriptionId : m.descriptionEn}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
