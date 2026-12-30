import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  History,
  PenLine,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  PhotoRecord,
  StoryListItem,
  StoryVersionRecord,
} from '../types';
import {
  ERA_OPTIONS,
  eraLabel,
  formatArchivalDate,
  shortHash,
  shortWallet,
  storyLanguageLabel,
} from '../types';
import { authFetch } from '../lib/firebase';
import { ArchivalImage } from './ArchivalImage';

interface StoryReaderProps {
  storyId: string;
  dataSaver: boolean;
  user: User | null;
  ownedWallets: string[];
  onBack: () => void;
  onOpenWitness: (walletAddress: string) => void;
  onNavigateLedger: () => void;
}

interface StoryDetailPayload {
  story: StoryListItem & { miningStartDate?: string };
  versions: StoryVersionRecord[];
  photos: PhotoRecord[];
  hashChainValid: boolean;
  merkleInclusion: {
    date: string;
    rootHash: string;
    proof: { sibling: string; position: 'left' | 'right' }[];
    verified: boolean;
    signatureValid: boolean;
  } | null;
}

export function StoryReader({
  storyId,
  dataSaver,
  user,
  ownedWallets,
  onBack,
  onOpenWitness,
  onNavigateLedger,
}: StoryReaderProps) {
  const [detail, setDetail] = useState<StoryDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editEra, setEditEra] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showProofSteps, setShowProofSteps] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/stories/${encodeURIComponent(storyId)}`);
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        throw new Error(data.error ?? 'Could not load story.');
      }
      const data = (await resp.json()) as StoryDetailPayload;
      setDetail(data);
      setEditTitle(data.story.title);
      setEditBody(data.story.body);
      setEditEra(data.story.eraTag);
      setEditLocation(data.story.locationLabel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load story.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetail();
  }, [storyId]);

  const isOwner = Boolean(
    user && detail && ownedWallets.includes(detail.story.walletAddress),
  );

  const handleAppendVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const resp = await authFetch(`/api/stories/${encodeURIComponent(storyId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle,
          body: editBody,
          eraTag: editEra,
          locationLabel: editLocation,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error ?? 'Failed to append new version.');
      setEditing(false);
      setFeedback('New version appended and chained with SHA-256. Prior history remains intact.');
      await loadDetail();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    try {
      const resp = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'story',
          targetId: storyId,
          reason: reportReason.trim(),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error ?? 'Could not submit report.');
      setReporting(false);
      setReportReason('');
      setFeedback('Report recorded in the public moderation queue and audit log.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Report failed.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[var(--ink-muted)]">
        Retrieving story and verifying SHA-256 chain…
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--accent-pi)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <p className="text-sm text-red-700 dark:text-red-400">{error ?? 'Story not found.'}</p>
      </div>
    );
  }

  const { story, versions, photos, hashChainValid, merkleInclusion } = detail;
  const paragraphs = story.body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Return to Stories
        </button>
        <div className="flex items-center gap-3">
          {isOwner && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md border border-[var(--border-strong)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
            >
              <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
              {editing ? 'Cancel Revision' : 'Append Revision'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setReporting((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            Report
          </button>
        </div>
      </div>

      {feedback && (
        <div className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--ink-primary)]">
          {feedback}
        </div>
      )}

      {reporting && (
        <form
          onSubmit={handleReport}
          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3 max-w-xl"
        >
          <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
            File a Moderation Report
          </h3>
          <textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            rows={3}
            required
            placeholder="Describe impersonation, spam, or archival concern…"
            className="w-full p-3 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent-pi)]"
          />
          <div className="flex gap-3">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] cursor-pointer"
            >
              Submit Report
            </button>
            <button
              type="button"
              onClick={() => setReporting(false)}
              className="px-4 py-2 text-xs text-[var(--ink-secondary)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Asymmetric Reading Canvas: 70% body / 30% cryptographic margin rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <article className="lg:col-span-8 space-y-8 max-w-2xl">
          <header className="space-y-4">
            <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-2">
              <span className="text-[var(--accent-pi)] font-medium">{eraLabel(story.eraTag)}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{storyLanguageLabel(story.language)}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{story.locationLabel}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{formatArchivalDate(story.createdAt)}</span>
              <span aria-hidden="true">&middot;</span>
              <span>Version {story.currentVersion}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.08] text-[var(--ink-primary)] headline-balance">
              {story.title}
            </h1>
            <div className="text-sm text-[var(--ink-secondary)] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>By</span>
              <button
                type="button"
                onClick={() => onOpenWitness(story.walletAddress)}
                className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-pi)] underline underline-offset-4 cursor-pointer"
              >
                {story.witnessName}
              </button>
              {story.verifiedAt && (
                <span className="inline-flex items-center gap-1 text-xs text-[var(--accent-gold)]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Verified Witness
                </span>
              )}
            </div>
          </header>

          {story.coverImage && (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              <ArchivalImage
                src={story.coverImage}
                alt={story.title}
                dataSaver={dataSaver}
                fallbackLabel={story.locationLabel}
                className="w-full max-h-[460px] object-cover"
              />
            </div>
          )}

          {editing ? (
            <form onSubmit={handleAppendVersion} className="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <p className="text-xs text-[var(--ink-muted)]">
                Editing never overwrites prior history. Saving appends Version {story.currentVersion + 1} chained to the previous SHA-256 hash.
              </p>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                className="w-full px-3 py-2 text-base font-medium bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={editEra}
                  onChange={(e) => setEditEra(e.target.value)}
                  className="px-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                >
                  {ERA_OPTIONS.map((era) => (
                    <option key={era} value={era}>{era}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  required
                  className="px-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                />
              </div>
              <textarea
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                rows={10}
                required
                className="w-full p-3 text-sm leading-relaxed bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-sm font-medium rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Chaining Version…' : `Append Version ${story.currentVersion + 1}`}
              </button>
            </form>
          ) : (
            <div className="space-y-5 text-[16px] leading-[1.82] text-[var(--ink-primary)]">
              {paragraphs.map((p, i) => (
                <p key={i} className={i === 0 ? 'drop-cap' : undefined}>
                  {p}
                </p>
              ))}
            </div>
          )}

          {photos.length > 0 && (
            <div className="space-y-4 pt-6 border-t border-[var(--border-hairline)]">
              {photos.map((photo) => (
                <figure key={photo.id} className="space-y-2">
                  <div className="border border-[var(--border-hairline)] overflow-hidden">
                    <ArchivalImage
                      src={photo.dataUrl}
                      alt={photo.caption ?? story.title}
                      dataSaver={dataSaver}
                      className="w-full max-h-[420px] object-cover"
                    />
                  </div>
                  <figcaption className="text-xs text-[var(--ink-muted)] font-mono">
                    {photo.caption ? `${photo.caption} · ` : ''}EXIF stripped · {photo.width}&times;{photo.height} · SHA-256 {shortHash(photo.sha256)}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </article>

        {/* Right Margin Rail: Cryptographic Proof & Immutable Version Chain */}
        <aside className="lg:col-span-4 space-y-6 lg:border-l lg:border-[var(--border-hairline)] lg:pl-8">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
              Bound Archival Identity
            </p>
            <button
              type="button"
              onClick={() => onOpenWitness(story.walletAddress)}
              className="font-mono text-xs text-[var(--accent-pi)] hover:underline break-all text-left cursor-pointer"
            >
              {story.walletAddress}
            </button>
            <p className="text-xs text-[var(--ink-muted)]">
              Short address: {shortWallet(story.walletAddress)}
            </p>
          </div>

          <div className="pt-5 border-t border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium">
              {hashChainValid ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-gold)]" aria-hidden="true" />
                  <span className="text-[var(--ink-primary)]">SHA-256 Hash Chain Intact</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-red-600" aria-hidden="true" />
                  <span className="text-red-700 dark:text-red-400">Chain Verification Mismatch</span>
                </>
              )}
            </div>
            <p className="font-mono text-[11px] break-all text-[var(--ink-muted)]">
              {story.latestHash}
            </p>
          </div>

          {merkleInclusion && (
            <div className="pt-5 border-t border-[var(--border-hairline)] space-y-2">
              <p className="text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
                Daily Merkle Seal
              </p>
              <p className="text-xs text-[var(--ink-primary)]">
                Sealed on <span className="tabular-nums font-medium">{merkleInclusion.date}</span>{' '}
                &middot; {merkleInclusion.verified ? 'Inclusion Verified' : 'Pending'}
                {merkleInclusion.signatureValid ? ' · Ed25519 Signed' : ''}
              </p>
              <p className="font-mono text-[11px] break-all text-[var(--ink-muted)]">
                Root: {shortHash(merkleInclusion.rootHash)}
              </p>
              <div className="flex items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => setShowProofSteps((v) => !v)}
                  className="text-xs text-[var(--accent-pi)] hover:underline cursor-pointer"
                >
                  {showProofSteps ? 'Hide Proof Path' : `View Proof (${merkleInclusion.proof.length} steps)`}
                </button>
                <button
                  type="button"
                  onClick={onNavigateLedger}
                  className="text-xs text-[var(--ink-secondary)] hover:underline cursor-pointer"
                >
                  Open Ledger
                </button>
              </div>
              {showProofSteps && (
                <ol className="mt-2 space-y-1.5 font-mono text-[10px] text-[var(--ink-muted)] border-t border-[var(--border-hairline)] pt-2">
                  {merkleInclusion.proof.map((step, idx) => (
                    <li key={idx} className="break-all">
                      {idx + 1}. [{step.position}] {step.sibling.slice(0, 24)}…
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Version History ({versions.length})</span>
            </div>
            <div className="space-y-3 divide-y divide-[var(--border-hairline)]">
              {versions.map((v) => (
                <div key={v.id} className="pt-2.5 first:pt-0 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[var(--ink-primary)] font-medium">
                    <span>Version {v.version}</span>
                    <span className="text-[var(--ink-muted)] font-normal tabular-nums">
                      {formatArchivalDate(v.createdAt)}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[var(--ink-muted)] break-all">
                    Hash: {shortHash(v.bodyHash)}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--ink-muted)] break-all">
                    Prev: {v.prevVersionHash ? shortHash(v.prevVersionHash) : 'GENESIS'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
