import { useState } from 'react';
import { ShieldCheck, Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppView, Locale } from '../types';
import { COPY } from '../i18n';

interface ArchiveHeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  locale: Locale;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function ArchiveHeader({
  activeView,
  onNavigate,
  locale,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}: ArchiveHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const t = COPY[locale];

  const navItems: { view: AppView; label: string }[] = [
    { view: 'archive', label: t.navArchive },
    { view: 'stories', label: t.navStories },
    { view: 'verify', label: t.navVerify },
    { view: 'ledger', label: t.navLedger },
    { view: 'search', label: t.navSearch },
  ];

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMenuOpen(false);
  };

  return (
    <div className="sticky top-0 z-40 no-print">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="w-full bg-[var(--bg-canvas)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('archive')}
            className="font-display text-2xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)] rounded-sm"
          >
            SAKSI·19
          </button>

          {/* Zone 2: 5 clean single-line text nav links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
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

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={user.email ?? 'Signed in'}
                className="px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-md border border-[var(--border-strong)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
              >
                {t.signOut}
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
              >
                {t.signIn}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              className="md:hidden p-2 text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-pi)]"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation sheet */}
        {menuOpen && (
          <nav
            aria-label="Mobile"
            className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 flex flex-col gap-1"
          >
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
