import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { WifiOff } from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import type {
  AppView,
  ArchiveOverview,
  Locale,
  WitnessSummary,
} from './types';
import { COPY } from './i18n';
import {
  loadOfflineDrafts,
  removeOfflineDraft,
  useOnlineStatus,
} from './lib/pwa';
import { ArchiveHeader } from './components/ArchiveHeader';
import { ArchiveHome } from './components/ArchiveHome';
import { StoriesDirectory } from './components/StoriesDirectory';
import { StoryReader } from './components/StoryReader';
import { GenealogyTree } from './components/GenealogyTree';
import { LivingMap } from './components/LivingMap';
import { EraTimeline } from './components/EraTimeline';
import { VerifyStudio } from './components/VerifyStudio';
import { WitnessProfileView } from './components/WitnessProfileView';
import { TransparencyLedger } from './components/TransparencyLedger';
import { SearchArchive } from './components/SearchArchive';
import { AdminDashboard } from './components/AdminDashboard';
import { ArchiveFooter } from './components/ArchiveFooter';

function parseInitialRoute(): {
  view: AppView;
  storyId: string | null;
  wallet: string | null;
} {
  if (typeof window === 'undefined') {
    return { view: 'archive', storyId: null, wallet: null };
  }
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view') as AppView | null;
  const wallet = params.get('wallet');
  const id = params.get('id');

  if (v === 'witness' && wallet) {
    return { view: 'witness', storyId: null, wallet };
  }
  if (v === 'story' && id) {
    return { view: 'story', storyId: id, wallet: null };
  }
  if (
    v &&
    [
      'archive',
      'stories',
      'genealogy',
      'map',
      'timeline',
      'verify',
      'ledger',
      'search',
      'admin',
    ].includes(v)
  ) {
    return { view: v, storyId: null, wallet: null };
  }
  return { view: 'archive', storyId: null, wallet: null };
}

export default function App() {
  const initial = parseInitialRoute();
  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<AppView>(initial.view);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(initial.storyId);
  const [activeWallet, setActiveWallet] = useState<string | null>(initial.wallet);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('saksi19_theme') === 'dark';
  });
  const [locale, setLocale] = useState<Locale>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem('saksi19_locale');
    return saved === 'id' ? 'id' : 'en';
  });
  const [dataSaver, setDataSaver] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('saksi19_datasaver') === '1';
  });

  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [ownedWitnesses, setOwnedWitnesses] = useState<WitnessSummary[]>([]);
  const [overview, setOverview] = useState<ArchiveOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const t = COPY[locale];

  // Sync dark mode, locale, dir (RTL-ready), and Data Saver preferences
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    window.localStorage.setItem('saksi19_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    window.localStorage.setItem('saksi19_locale', locale);
    document.documentElement.lang = locale;
    document.documentElement.dir = 'ltr';
  }, [locale]);

  useEffect(() => {
    window.localStorage.setItem('saksi19_datasaver', dataSaver ? '1' : '0');
  }, [dataSaver]);

  // Sync URL query params for shareable QR code & certificate deep links
  const updateUrl = useCallback(
    (view: AppView, storyId: string | null = null, wallet: string | null = null) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams();
      if (view !== 'archive') params.set('view', view);
      if (view === 'story' && storyId) params.set('id', storyId);
      if (view === 'witness' && wallet) params.set('wallet', wallet);
      const next = params.toString() ? `?${params.toString()}` : window.location.pathname;
      window.history.replaceState({}, '', next);
    },
    [],
  );

  const navigate = useCallback(
    (view: AppView) => {
      setActiveView(view);
      if (view !== 'story') setActiveStoryId(null);
      if (view !== 'witness') setActiveWallet(null);
      updateUrl(view);
      window.scrollTo({ top: 0, behavior: dataSaver ? 'auto' : 'smooth' });
    },
    [dataSaver, updateUrl],
  );

  const openStory = useCallback(
    (storyId: string) => {
      setActiveStoryId(storyId);
      setActiveView('story');
      updateUrl('story', storyId, null);
      window.scrollTo({ top: 0, behavior: dataSaver ? 'auto' : 'smooth' });
    },
    [dataSaver, updateUrl],
  );

  const openWitness = useCallback(
    (walletAddress: string) => {
      setActiveWallet(walletAddress);
      setActiveView('witness');
      updateUrl('witness', null, walletAddress);
      window.scrollTo({ top: 0, behavior: dataSaver ? 'auto' : 'smooth' });
    },
    [dataSaver, updateUrl],
  );

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const resp = await fetch('/api/archive/overview');
      if (!resp.ok) throw new Error('Unable to load archive summary.');
      setOverview((await resp.json()) as ArchiveOverview);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'Unable to reach archive.');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!auth.currentUser) {
      setOwnedWitnesses([]);
      setIsAdmin(false);
      return;
    }
    try {
      const resp = await authFetch('/api/me');
      if (!resp.ok) return;
      const body = (await resp.json()) as {
        ownedWitnesses?: WitnessSummary[];
        isAdmin?: boolean;
      };
      setOwnedWitnesses(body.ownedWitnesses ?? []);
      setIsAdmin(Boolean(body.isAdmin));
    } catch {
      // Ignore silent refresh error
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthLoading(false);
      if (current) {
        void refreshAccount();
      } else {
        setOwnedWitnesses([]);
        setIsAdmin(false);
      }
    });
    return () => unsubscribe();
  }, [refreshAccount]);

  // Auto-sync offline story drafts when connectivity returns for a signed-in Witness
  useEffect(() => {
    if (!isOnline || !user || ownedWitnesses.length === 0) return;
    const pending = loadOfflineDrafts().filter((d) =>
      ownedWitnesses.some((w) => w.walletAddress === d.walletAddress),
    );
    if (pending.length === 0) return;

    let cancelled = false;
    const sync = async () => {
      setSyncNotice(t.syncingDrafts);
      let synced = 0;
      for (const draft of pending) {
        if (cancelled) return;
        try {
          const resp = await authFetch('/api/stories', {
            method: 'POST',
            body: JSON.stringify({
              walletAddress: draft.walletAddress,
              title: draft.title,
              eraTag: draft.eraTag,
              language: draft.language,
              locationLabel: draft.locationLabel,
              body: draft.body,
              photo: draft.photo ?? null,
            }),
          });
          if (resp.ok) {
            removeOfflineDraft(draft.localId);
            synced += 1;
          }
        } catch {
          // Keep draft intact for next reconnect
        }
      }
      if (!cancelled) {
        if (synced > 0) {
          setSyncNotice(`${synced} ${t.draftsSynced}`);
          void loadOverview();
          window.setTimeout(() => setSyncNotice(null), 5000);
        } else {
          setSyncNotice(null);
        }
      }
    };
    void sync();
    return () => {
      cancelled = true;
    };
  }, [isOnline, user, ownedWitnesses, loadOverview, t.draftsSynced, t.syncingDrafts]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
      setOwnedWitnesses([]);
      setIsAdmin(false);
      if (activeView === 'admin') navigate('archive');
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  const ownedWallets = ownedWitnesses.map((w) => w.walletAddress);

  return (
    <div
      className={`min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] ${
        dataSaver ? 'data-saver' : ''
      }`}
    >
      <ArchiveHeader
        activeView={activeView}
        onNavigate={navigate}
        locale={locale}
        onSetLocale={setLocale}
        dataSaver={dataSaver}
        onToggleDataSaver={() => setDataSaver((prev) => !prev)}
        user={user}
        isAdmin={isAdmin}
        authLoading={authLoading}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      {!isOnline && (
        <div
          role="status"
          className="w-full bg-[var(--bg-surface)] border-b border-[var(--border-strong)] px-4 py-2 text-xs text-center flex items-center justify-center gap-2 no-print"
        >
          <WifiOff className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
          <span>{t.offlineNotice}</span>
        </div>
      )}

      {syncNotice && (
        <div
          role="status"
          className="w-full bg-[var(--bg-surface)] border-b border-[var(--accent-pi)]/40 px-4 py-2 text-xs text-center text-[var(--accent-pi)] no-print"
        >
          {syncNotice}
        </div>
      )}

      <main className="flex-1">
        {activeView === 'archive' && (
          <ArchiveHome
            overview={overview}
            loading={overviewLoading}
            error={overviewError}
            locale={locale}
            dataSaver={dataSaver}
            onNavigateVerify={() => navigate('verify')}
            onNavigateStories={() => navigate('stories')}
            onNavigateLedger={() => navigate('ledger')}
            onOpenStory={openStory}
            onOpenWitness={openWitness}
          />
        )}

        {activeView === 'stories' && (
          <StoriesDirectory
            dataSaver={dataSaver}
            onOpenStory={openStory}
            onOpenWitness={openWitness}
            onNavigateVerify={() => navigate('verify')}
          />
        )}

        {activeView === 'story' && activeStoryId && (
          <StoryReader
            storyId={activeStoryId}
            dataSaver={dataSaver}
            user={user}
            ownedWallets={ownedWallets}
            onBack={() => navigate('stories')}
            onOpenWitness={openWitness}
            onNavigateLedger={() => navigate('ledger')}
          />
        )}

        {activeView === 'genealogy' && (
          <GenealogyTree
            locale={locale}
            dataSaver={dataSaver}
            onOpenWitness={openWitness}
          />
        )}

        {activeView === 'map' && (
          <LivingMap
            locale={locale}
            dataSaver={dataSaver}
            user={user}
            ownedWitnesses={ownedWitnesses}
          />
        )}

        {activeView === 'timeline' && <EraTimeline locale={locale} />}

        {activeView === 'verify' && (
          <VerifyStudio
            locale={locale}
            user={user}
            ownedWitnesses={ownedWitnesses}
            onSignIn={() => void handleSignIn()}
            onRefreshAccount={async () => {
              await refreshAccount();
              await loadOverview();
            }}
            onOpenStory={openStory}
            onOpenWitness={openWitness}
          />
        )}

        {activeView === 'witness' && activeWallet && (
          <WitnessProfileView
            walletAddress={activeWallet}
            locale={locale}
            user={user}
            ownedWallets={ownedWallets}
            onBack={() => navigate('archive')}
            onOpenStory={openStory}
            onOpenWitness={openWitness}
            onRefreshAccount={async () => {
              await refreshAccount();
              await loadOverview();
            }}
          />
        )}

        {activeView === 'ledger' && (
          <TransparencyLedger locale={locale} user={user} />
        )}

        {activeView === 'search' && (
          <SearchArchive onOpenStory={openStory} onOpenWitness={openWitness} />
        )}

        {activeView === 'admin' && isAdmin && <AdminDashboard locale={locale} />}
      </main>

      <ArchiveFooter
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((prev) => !prev)}
        locale={locale}
        onToggleLocale={() => setLocale((prev) => (prev === 'en' ? 'id' : 'en'))}
        dataSaver={dataSaver}
        onToggleDataSaver={() => setDataSaver((prev) => !prev)}
      />
    </div>
  );
}
