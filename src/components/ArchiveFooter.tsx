import { Globe, Moon, Sun, Zap } from 'lucide-react';
import type { Locale } from '../types';
import { COPY } from '../i18n';
import { PWAInstallButton } from './PWAInstallButton';

interface ArchiveFooterProps {
  darkMode: boolean;
  onToggleDark: () => void;
  locale: Locale;
  onToggleLocale: () => void;
  dataSaver: boolean;
  onToggleDataSaver: () => void;
}

export function ArchiveFooter({
  darkMode,
  onToggleDark,
  locale,
  onToggleLocale,
  dataSaver,
  onToggleDataSaver,
}: ArchiveFooterProps) {
  const t = COPY[locale];

  return (
    <footer className="mt-16 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="font-display text-xl font-semibold text-[var(--ink-primary)]">
            SAKSI·19 — The Eternal Archive of Pi Pioneers
          </p>
          <p className="text-xs text-[var(--ink-muted)] max-w-md">
            Independent open-memory archive for Pi Network Pioneers. Never affiliated with Pi Ecosystem approvals; never requests passphrases or keys.
          </p>
        </div>

        {/* Reading & Accessibility Preferences */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <PWAInstallButton locale={locale} />
          <button
            type="button"
            onClick={onToggleLocale}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            {locale === 'en' ? 'English / ID' : 'Bahasa / EN'}
          </button>

          <button
            type="button"
            onClick={onToggleDataSaver}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer whitespace-nowrap ${
              dataSaver
                ? 'border-[var(--accent-pi)] bg-[var(--accent-pi)] text-white dark:text-[#120D1F]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            {dataSaver ? t.dataSaverOn : t.dataSaverOff}
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap"
          >
            {darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                {t.lightMode}
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                {t.darkMode}
              </>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}
