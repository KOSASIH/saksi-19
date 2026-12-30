import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import type {
  AppView,
  ArchiveOverview,
  Locale,
  WitnessSummary,
} from './types';
import { ArchiveHeader } from './components/ArchiveHeader';
import { ArchiveHome } from './components/ArchiveHome';
import { StoriesDirectory } from './components/StoriesDirectory';
import { StoryReader } from './components/StoryReader';
import { VerifyStudio } from './components/VerifyStudio';
import { WitnessProfileView } from './components/WitnessProfileView';
import { TransparencyLedger } from './components/TransparencyLedger';
import { SearchArchive } from './components/SearchArchive';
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
  if (v && ['archive', 'stories', 'verify', 'ledger', 'search'].includes(v)) {
    return { view: v, storyId: null, wallet: null };
  }
  return { view: 'archive', storyId: null, wallet: null };
}

export default function App() {
  const initial = parseInitialRoute();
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
  const [authLoading, setAuthLoading] = useState(true);
  const [ownedWitnesses, setOwnedWitnesses] = useState<WitnessSummary[]>([]);
  const [overview, setOverview] = useState<ArchiveOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    window.localStorage.setItem('saksi19_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    window.localStorage.setItem('saksi19_locale', locale);
    document.documentElement.lang = locale;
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
      return;
    }
    try {
      const resp = await authFetch('/api/me');
      if (!resp.ok) return;
      const body = (await resp.json()) as { ownedWitnesses?: WitnessSummary[] };
      setOwnedWitnesses(body.ownedWitnesses ?? []);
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
      }
    });
    return () => unsubscribe();
  }, [refreshAccount]);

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
        user={user}
        authLoading={authLoading}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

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

        {activeView === 'verify' && (
          <VerifyStudio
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
