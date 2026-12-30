import { useState } from 'react';
import { Globe, Menu, ShieldCheck, X, Zap } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppView, Locale } from '../types';
import { COPY } from '../i18n';

interface ArchiveHeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  locale: Locale;
  onSetLocale: (next: Locale) => void;
  dataSaver: boolean;
  onToggleDataSaver: () => void;
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function ArchiveHeader({
  activeView,
  onNavigate,
  locale,
  onSetLocale,
  dataSaver,
  onToggleDataSaver,
  user,
  isAdmin,
  authLoading,
  onSignIn,
  onSignOut,
}: ArchiveHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const t = COPY[locale];

  const navItems: { view: AppView; label: string }[] = [
    { view: 'archive', label: t.navArchive },
    { view: 'stories', label: t.navStories },
    { view: 'genealogy', label: t.navGenealogy },
    { view: 'map', label: t.navMap },
    { view: 'timeline', label: t.navTimeline },
    { view: 'verify', label: t.navVerify },
    { view: 'ledger', label: t.navLedger },
    { view: 'search', label: t.navSearch },
  ];

  if (isAdmin) {
    navItems.push({ view: 'admin', label: t.navAdmin });
  }

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMenuOpen(false);
  };

  return (
    <div className="sticky top-0 z-40 no-print">
      <header className="w-full bg-[var(--bg-canvas)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('archive')}
            className="font-display text-2xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)] rounded-sm"
          >
            SAKSI·19
          </button>

          {/* Zone 2: Desktop Navigation */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-5 text-[13px] font-medium"
          >
            {navItems.map((item) => {
              const isActive =
                activeView === item.view ||
                (activeView === 'story' && item.view === 'stories') ||
                (activeView === 'witness' && item.view === 'archive');
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b ${
                    isActive
                      ? 'text-[var(--ink-primary)] border-[var(--accent-pi)]'
                      : 'text-[var(--ink-secondary)] border-transparent hover:text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                  } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switch + Auth Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Interface language"
              className="inline-flex items-center border border-[var(--border-hairline)] rounded-md overflow-hidden text-[11px] font-mono shrink-0"
            >
              <button
                type="button"
                onClick={() => onSetLocale('en')}
                aria-pressed={locale === 'en'}
                className={`px-2 py-1 cursor-pointer transition-colors ${
                  locale === 'en'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)] font-medium'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onSetLocale('id')}
                aria-pressed={locale === 'id'}
                className={`px-2 py-1 cursor-pointer transition-colors ${
                  locale === 'id'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)] font-medium'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                ID
              </button>
            </div>

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={user.email ?? 'Signed in'}
                className="px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-md border border-[var(--border-strong)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
              >
                {t.signOut}
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
              >
                {t.signIn}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              className="lg:hidden p-2 text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet navigation sheet */}
        {menuOpen && (
          <nav
            aria-label="Mobile"
            className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 space-y-3"
          >
            <div className="grid grid-cols-2 gap-1">
              {navItems.map((item) => (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`text-left px-3 py-2.5 text-sm rounded-md cursor-pointer ${
                    activeView === item.view
                      ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSetLocale(locale === 'en' ? 'id' : 'en')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                {locale === 'en' ? 'Bahasa Indonesia (ID)' : 'English (EN)'}
              </button>
              <button
                type="button"
                onClick={onToggleDataSaver}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border cursor-pointer ${
                  dataSaver
                    ? 'border-[var(--accent-pi)] bg-[var(--accent-pi)] text-white dark:text-[#120D1F]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                {dataSaver ? t.dataSaverOn : t.dataSaverOff}
              </button>
            </div>
          </nav>
        )}
      </header>

      {/* Permanent, unmissable passphrase safety banner */}
      <div
        role="region"
        aria-label="Wallet safety notice"
        className="w-full bg-[#161A26] dark:bg-[#23193A] text-[#F4F0E8] border-b border-[var(--accent-gold)]/40"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-center gap-2 text-xs text-center leading-tight">
          <ShieldCheck className="w-3.5 h-3.5 text-[#D5B05C] shrink-0" aria-hidden="true" />
          <span>{t.safetyBanner}</span>
        </div>
      </div>
    </div>
  );
}
