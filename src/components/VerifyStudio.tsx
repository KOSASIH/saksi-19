import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ImagePlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  Locale,
  StoryLanguage,
  VerificationChallenge,
  WitnessSummary,
} from '../types';
import { ERA_OPTIONS, looksLikeSecret } from '../types';
import { COPY } from '../i18n';
import { authFetch } from '../lib/firebase';
import { compressAndStripExif } from '../lib/image-privacy';
import {
  loadOfflineDrafts,
  removeOfflineDraft,
  saveOfflineDraft,
  useOnlineStatus,
  type OfflineStoryDraft,
} from '../lib/pwa';

interface VerifyStudioProps {
  locale: Locale;
  user: User | null;
  ownedWitnesses: WitnessSummary[];
  onSignIn: () => void;
  onRefreshAccount: () => Promise<void>;
  onOpenStory: (storyId: string) => void;
  onOpenWitness: (walletAddress: string) => void;
}

export function VerifyStudio({
  locale,
  user,
  ownedWitnesses,
  onSignIn,
  onRefreshAccount,
  onOpenStory,
  onOpenWitness,
}: VerifyStudioProps) {
  const t = COPY[locale];
  const isOnline = useOnlineStatus();

  const [network, setNetwork] = useState<'testnet' | 'mainnet'>('testnet');
  const [expectedWallet, setExpectedWallet] = useState('');
  const [challenge, setChallenge] = useState<VerificationChallenge | null>(null);
  const [archiveWalletConfigured, setArchiveWalletConfigured] = useState(true);
  const [horizonHost, setHorizonHost] = useState('api.testnet.minepi.com');
  const [challengeBusy, setChallengeBusy] = useState(false);
  const [checkBusy, setCheckBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Story composer state (for verified owners)
  const [selectedWallet, setSelectedWallet] = useState('');
  const [storyTitle, setStoryTitle] = useState('');
  const [storyEra, setStoryEra] = useState<string>('Founder Era 2019');
  const [storyLanguage, setStoryLanguage] = useState<StoryLanguage>(
    locale === 'id' ? 'id' : 'en',
  );
  const [storyLocation, setStoryLocation] = useState('');
  const [storyBody, setStoryBody] = useState('');
  const [storyPhoto, setStoryPhoto] = useState<{
    dataUrl: string;
    width: number;
    height: number;
    bytesApprox: number;
    caption: string;
  } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishFeedback, setPublishFeedback] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<OfflineStoryDraft[]>(() => loadOfflineDrafts());

  useEffect(() => {
    if (!selectedWallet && ownedWitnesses[0]?.walletAddress) {
      setSelectedWallet(ownedWitnesses[0].walletAddress);
    }
  }, [ownedWitnesses, selectedWallet]);

  useEffect(() => {
    if (!user || !isOnline) return;
    const loadExisting = async () => {
      try {
        const resp = await authFetch('/api/verification/challenges');
        if (!resp.ok) return;
        const data = (await resp.json()) as { challenges: VerificationChallenge[] };
        const pending = data.challenges.find(
          (c) => c.status === 'pending' && new Date(c.expiresAt).getTime() > Date.now(),
        );
        if (pending) setChallenge(pending);
      } catch {
        // Ignore silent preload failures
      }
    };
    void loadExisting();
  }, [user, isOnline]);

  const copyText = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  const handleGenerateChallenge = async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (expectedWallet.trim() && looksLikeSecret(expectedWallet)) {
      setExpectedWallet('');
      setErrorMessage(
        'Blocked immediately for your safety: never paste a passphrase or private secret key. Only public G... addresses are accepted.',
      );
      return;
    }

    setChallengeBusy(true);
    try {
      const resp = await authFetch('/api/verification/challenges', {
        method: 'POST',
        body: JSON.stringify({
          network,
          expectedWallet: expectedWallet.trim() || undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error ?? 'Could not generate challenge.');
      setChallenge(data.challenge);
      setArchiveWalletConfigured(Boolean(data.archiveWalletConfigured));
      if (data.horizonHost) setHorizonHost(data.horizonHost);
      setStatusMessage(
        `Challenge code ${data.challenge.code} created. Valid for 15 minutes.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Challenge creation failed.');
    } finally {
      setChallengeBusy(false);
    }
  };

  const handleCheckChallenge = async () => {
    if (!challenge) return;
    setErrorMessage(null);
    setCheckBusy(true);
    try {
      const resp = await authFetch(
        `/api/verification/challenges/${encodeURIComponent(challenge.code)}/check`,
        { method: 'POST' },
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error ?? 'Verification check failed.');
      if (data.challenge) setChallenge(data.challenge);
      setStatusMessage(data.message ?? 'Checked Pi Horizon ledger.');
      if (data.matched) {
        await onRefreshAccount();
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Horizon check failed.');
    } finally {
      setCheckBusy(false);
    }
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setPublishFeedback(null);
    try {
      const compressed = await compressAndStripExif(file);
      setStoryPhoto({ ...compressed, caption: '' });
    } catch (err) {
      setPublishFeedback(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const handleSaveDraft = () => {
    if (!storyTitle.trim() && !storyBody.trim()) return;
    saveOfflineDraft({
      walletAddress: selectedWallet || ownedWitnesses[0]?.walletAddress || '',
      title: storyTitle.trim() || 'Untitled Draft',
      eraTag: storyEra,
      language: storyLanguage,
      locationLabel: storyLocation.trim() || 'City, Country',
      body: storyBody,
      photo: storyPhoto
        ? {
            dataUrl: storyPhoto.dataUrl,
            width: storyPhoto.width,
            height: storyPhoto.height,
            caption: storyPhoto.caption.trim() || null,
          }
        : null,
    });
    setDrafts(loadOfflineDrafts());
    setPublishFeedback(t.draftSavedOffline);
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishFeedback(null);
    if (!selectedWallet) {
      setPublishFeedback('Verify a Pi wallet first before publishing a story.');
      return;
    }

    if (!isOnline) {
      handleSaveDraft();
      setStoryTitle('');
      setStoryBody('');
      setStoryLocation('');
      setStoryPhoto(null);
      return;
    }

    setPublishBusy(true);
    try {
      const resp = await authFetch('/api/stories', {
        method: 'POST',
        body: JSON.stringify({
          walletAddress: selectedWallet,
          title: storyTitle,
          eraTag: storyEra,
          language: storyLanguage,
          locationLabel: storyLocation,
          body: storyBody,
          photo: storyPhoto
            ? {
                dataUrl: storyPhoto.dataUrl,
                width: storyPhoto.width,
                height: storyPhoto.height,
                caption: storyPhoto.caption.trim() || null,
              }
            : null,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error ?? 'Could not publish story.');
      setStoryTitle('');
      setStoryBody('');
      setStoryLocation('');
      setStoryPhoto(null);
      if (data.story?.id) {
        onOpenStory(data.story.id);
      } else {
        setPublishFeedback('Story published and sealed into today’s Merkle root.');
      }
    } catch (err) {
      // Preserve draft automatically if network drops during publish
      saveOfflineDraft({
        walletAddress: selectedWallet,
        title: storyTitle,
        eraTag: storyEra,
        language: storyLanguage,
        locationLabel: storyLocation,
        body: storyBody,
        photo: null,
      });
      setDrafts(loadOfflineDrafts());
      setPublishFeedback(
        `${err instanceof Error ? err.message : 'Publishing failed.'} A local draft copy was kept safely on this device.`,
      );
    } finally {
      setPublishBusy(false);
    }
  };

  const handleLoadDraftIntoForm = (draft: OfflineStoryDraft) => {
    setStoryTitle(draft.title);
    setStoryEra(draft.eraTag);
    setStoryLanguage(draft.language);
    setStoryLocation(draft.locationLabel);
    setStoryBody(draft.body);
    if (draft.walletAddress) setSelectedWallet(draft.walletAddress);
    setDrafts(removeOfflineDraft(draft.localId));
  };

  const minutesRemaining = challenge
    ? Math.max(0, Math.round((new Date(challenge.expiresAt).getTime() - Date.now()) / 60000))
    : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2 max-w-3xl">
        <p className="text-xs tracking-[0.14em] uppercase text-[var(--accent-pi)] font-medium">
          Challenge-Response Proof of Ownership
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)] headline-balance">
          Prove wallet ownership without ever touching your passphrase.
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
          SAKSI·19 verifies ownership directly on the Pi blockchain using a one-time 8-character memo challenge sent to the official archive wallet.
        </p>
      </div>

      {!user ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 sm:p-10 space-y-4 max-w-2xl">
          <div className="flex items-center gap-2 text-[var(--accent-gold)]">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <span className="text-sm font-medium text-[var(--ink-primary)]">
              Sign in first to link your archival session
            </span>
          </div>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            Your Google sign-in only protects edits to your Witness profile and stories. Your Pi wallet passphrase, seed phrase, and private keys are never requested or accepted anywhere in this application.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-2.5 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-sm font-medium cursor-pointer hover:opacity-90"
          >
            Sign In with Google
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Wallet Challenge Flow */}
          <section className="lg:col-span-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                01. Generate Memo Challenge
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Signed in as {user.email}
              </p>
            </div>

            <div className="space-y-3">
              <span className="block text-xs font-medium text-[var(--ink-secondary)]">
                Select Pi Network
              </span>
              <div className="inline-flex p-1 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md">
                {(['testnet', 'mainnet'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setNetwork(mode)}
                    className={`px-4 py-1.5 text-xs font-medium rounded-sm cursor-pointer transition-colors ${
                      network === mode
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {mode === 'testnet' ? 'Testnet (0.0000001 Pi)' : 'Mainnet (0.01 Pi)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="expected-wallet-input"
                className="block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Optional: your public wallet address (<span className="font-mono">G…</span>)
              </label>
              <input
                id="expected-wallet-input"
                type="text"
                value={expectedWallet}
                onChange={(e) => {
                  setExpectedWallet(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="G... (56 uppercase characters, optional)"
                autoComplete="off"
                spellCheck={false}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent-pi)]"
              />
            </div>

            <button
              type="button"
              onClick={handleGenerateChallenge}
              disabled={challengeBusy || !isOnline}
              className="px-5 py-2.5 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-sm font-medium cursor-pointer hover:opacity-90 disabled:opacity-60"
            >
              {challengeBusy ? 'Generating Code…' : 'Generate 8-Character Challenge'}
            </button>

            {errorMessage && (
              <p className="flex items-start gap-2 text-xs text-red-700 dark:text-red-400 border border-red-300 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 p-3">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </p>
            )}

            {statusMessage && (
              <p className="text-xs text-[var(--ink-primary)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3">
                {statusMessage}
              </p>
            )}

            {challenge && (
              <div className="pt-5 border-t border-[var(--border-hairline)] space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                    Active Challenge · {challenge.status.toUpperCase()}
                  </span>
                  <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {challenge.status === 'pending'
                      ? `${minutesRemaining} min remaining`
                      : challenge.network.toUpperCase()}
                  </span>
                </div>

                <div className="bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                      Transaction Memo Code
                    </p>
                    <p className="font-mono text-2xl font-medium tracking-[0.18em] text-[var(--accent-pi)]">
                      {challenge.code}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('memo', challenge.code)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[var(--border-hairline)] rounded-md hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    {copiedField === 'memo' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <dl className="space-y-3 text-xs">
                  <div className="flex flex-col gap-1">
                    <dt className="text-[var(--ink-muted)]">Recipient (Official Archive Wallet)</dt>
                    <dd className="flex items-center justify-between gap-2 font-mono break-all text-[var(--ink-primary)] bg-[var(--bg-elevated)] px-3 py-2 border border-[var(--border-hairline)]">
                      <span>{challenge.targetWallet}</span>
                      <button
                        type="button"
                        onClick={() => copyText('target', challenge.targetWallet)}
                        className="shrink-0 text-[var(--accent-pi)] hover:underline cursor-pointer"
                      >
                        {copiedField === 'target' ? 'Copied' : 'Copy'}
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                    <dt className="text-[var(--ink-muted)]">Minimum Amount</dt>
                    <dd className="font-mono text-[var(--ink-primary)] tabular-nums">
                      {challenge.expectedAmount} Pi
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                    <dt className="text-[var(--ink-muted)]">Horizon Endpoint</dt>
                    <dd className="font-mono text-[var(--ink-primary)]">{horizonHost}</dd>
                  </div>
                </dl>

                {!archiveWalletConfigured && (
                  <p className="text-xs text-[var(--accent-gold)] leading-relaxed">
                    Placeholder active: set <span className="font-mono">ARCHIVE_WALLET_ADDRESS</span> in server environment settings to your official 56-character Pi public wallet address so Horizon polling can match incoming transactions.
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleCheckChallenge}
                  disabled={checkBusy || challenge.status === 'verified' || !isOnline}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${checkBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {challenge.status === 'verified'
                    ? 'Verified On-Chain'
                    : checkBusy
                      ? 'Checking Pi Horizon…'
                      : 'Check Transaction Now'}
                </button>
              </div>
            )}
          </section>

          {/* Right: Owned Verified Wallets & Story Publishing */}
          <section className="lg:col-span-6 space-y-6">
            <div className="border border-[var(--border-hairline)] p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                02. Your Verified Witness Records
              </h2>
              {ownedWitnesses.length === 0 ? (
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  No verified wallet is bound to this account yet. Complete the memo challenge on the left to mint your permanent Akta Pioneer record and unlock story publishing.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {ownedWitnesses.map((w) => (
                    <div key={w.walletAddress} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[var(--ink-primary)] flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
                          <span className="truncate">{w.displayName}</span>
                        </p>
                        <p className="font-mono text-[11px] text-[var(--ink-muted)] truncate">
                          {w.walletAddress}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenWitness(w.walletAddress)}
                        className="text-xs font-medium text-[var(--accent-pi)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open Certificate
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handlePublishStory}
              className="border border-[var(--border-hairline)] p-6 sm:p-8 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                  03. Publish a Pioneer Story
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Proof-of-wallet gated. Photos are resized and stripped of EXIF/GPS metadata on your device. Works offline via local draft sync.
                </p>
              </div>

              {ownedWitnesses.length > 0 && (
                <div>
                  <label htmlFor="story-wallet" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Signing Witness Wallet
                  </label>
                  <select
                    id="story-wallet"
                    value={selectedWallet}
                    onChange={(e) => setSelectedWallet(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                  >
                    {ownedWitnesses.map((w) => (
                      <option key={w.walletAddress} value={w.walletAddress}>
                        {w.displayName} ({w.walletAddress.slice(0, 10)}…)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <input
                type="text"
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                required
                placeholder="Story title"
                className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent-pi)]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={storyEra}
                  onChange={(e) => setStoryEra(e.target.value)}
                  className="px-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                >
                  {ERA_OPTIONS.map((era) => (
                    <option key={era} value={era}>{era}</option>
                  ))}
                </select>
                <select
                  aria-label={t.storyLanguageLabel}
                  value={storyLanguage}
                  onChange={(e) => setStoryLanguage(e.target.value as StoryLanguage)}
                  className="px-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                >
                  <option value="en">English</option>
                  <option value="id">Bahasa Indonesia</option>
                  <option value="other">Original Language</option>
                </select>
                <input
                  type="text"
                  value={storyLocation}
                  onChange={(e) => setStoryLocation(e.target.value)}
                  required
                  placeholder="City, Country"
                  className="px-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                />
              </div>

              <textarea
                value={storyBody}
                onChange={(e) => setStoryBody(e.target.value)}
                rows={7}
                required
                placeholder="Tell the memory clearly: your first phone in 2019, who invited you, KYC hurdles, or your first peer-to-peer trade…"
                className="w-full p-3.5 text-sm leading-relaxed bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent-pi)]"
              />

              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[var(--border-strong)] rounded-md cursor-pointer hover:bg-[var(--bg-surface)]">
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>{photoBusy ? 'Stripping EXIF…' : 'Attach Optional Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoSelected}
                    className="sr-only"
                  />
                </label>

                {storyPhoto && (
                  <div className="border border-[var(--border-hairline)] p-3 flex items-start gap-3 bg-[var(--bg-surface)]">
                    <img
                      src={storyPhoto.dataUrl}
                      alt="Compressed preview"
                      className="w-16 h-16 object-cover border border-[var(--border-hairline)] shrink-0"
                    />
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <p className="text-[11px] font-mono text-[var(--ink-muted)]">
                        EXIF stripped · {storyPhoto.width}&times;{storyPhoto.height} · ~{Math.round(storyPhoto.bytesApprox / 1024)} KB
                      </p>
                      <input
                        type="text"
                        value={storyPhoto.caption}
                        onChange={(e) =>
                          setStoryPhoto((prev) =>
                            prev ? { ...prev, caption: e.target.value } : null,
                          )
                        }
                        placeholder="Optional caption"
                        className="w-full px-2.5 py-1 text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setStoryPhoto(null)}
                      aria-label="Remove photo"
                      className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {publishFeedback && (
                <p className="text-xs text-[var(--accent-pi)]">{publishFeedback}</p>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={publishBusy || ownedWitnesses.length === 0}
                  className="flex-1 px-5 py-2.5 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-sm font-medium cursor-pointer hover:opacity-90 disabled:opacity-50"
                >
                  {!isOnline
                    ? t.saveDraftOffline
                    : publishBusy
                      ? 'Hashing & Sealing Story…'
                      : 'Publish & Hash Story'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-4 py-2.5 rounded-md border border-[var(--border-strong)] text-xs font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                >
                  {t.saveDraftOffline}
                </button>
              </div>
            </form>

            {drafts.length > 0 && (
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
                <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                  Saved Offline Drafts ({drafts.length})
                </p>
                <ul className="divide-y divide-[var(--border-hairline)] text-xs">
                  {drafts.map((d) => (
                    <li key={d.localId} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--ink-primary)] truncate">{d.title}</p>
                        <p className="text-[var(--ink-muted)]">{d.eraTag} · {d.locationLabel}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadDraftIntoForm(d)}
                          className="text-[var(--accent-pi)] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label="Delete draft"
                          onClick={() => setDrafts(removeOfflineDraft(d.localId))}
                          className="p-1 text-[var(--ink-muted)] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
