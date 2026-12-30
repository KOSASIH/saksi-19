import { useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Locale } from '../types';
import { COPY } from '../i18n';
import { usePWAInstall } from '../lib/pwa';

interface PWAInstallButtonProps {
  locale: Locale;
}

export function PWAInstallButton({ locale }: PWAInstallButtonProps) {
  const t = COPY[locale];
  const { canPrompt, isInstalled, isIos, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled || (!canPrompt && !isIos)) {
    return null;
  }

  const handleClick = async () => {
    if (canPrompt) {
      await promptInstall();
    } else if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--accent-pi)] text-[var(--accent-pi)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap text-xs font-medium"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {t.installApp}
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-label={t.installIosTitle}
          className="fixed inset-x-4 bottom-6 sm:inset-x-auto sm:right-6 sm:bottom-16 z-50 max-w-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 shadow-xl space-y-2"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              {t.installIosTitle}
            </h3>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              aria-label="Close"
              className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {t.installIosSteps}
          </p>
        </div>
      )}
    </div>
  );
}
