import { useEffect, useState } from 'react';
import type { StoryLanguage } from '../types';

export interface OfflineStoryDraft {
  localId: string;
  walletAddress: string;
  title: string;
  eraTag: string;
  language: StoryLanguage;
  locationLabel: string;
  body: string;
  photo?: {
    dataUrl: string;
    width: number;
    height: number;
    caption: string | null;
  } | null;
  savedAt: string;
}

const DRAFT_STORAGE_KEY = 'saksi19_offline_story_drafts_v1';

export function loadOfflineDrafts(): OfflineStoryDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineStoryDraft[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineDraft(draft: Omit<OfflineStoryDraft, 'localId' | 'savedAt'>): OfflineStoryDraft {
  const entry: OfflineStoryDraft = {
    ...draft,
    localId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
  };
  const current = loadOfflineDrafts();
  const next = [entry, ...current].slice(0, 20);
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Retry without photo payload if storage quota is tight
    const lightweight: OfflineStoryDraft = { ...entry, photo: null };
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify([lightweight, ...current].slice(0, 20)),
    );
    return lightweight;
  }
  return entry;
}

export function removeOfflineDraft(localId: string): OfflineStoryDraft[] {
  const next = loadOfflineDrafts().filter((d) => d.localId !== localId);
  window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return online;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIos, setIsIos] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error Safari standalone property
      Boolean(window.navigator.standalone);
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua) && !standalone);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return result.outcome;
  };

  return {
    canPrompt: Boolean(deferredPrompt),
    isInstalled,
    isIos,
    promptInstall,
  };
}
