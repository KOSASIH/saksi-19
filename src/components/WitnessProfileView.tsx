import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Flag,
  PenLine,
  Plus,
  Printer,
  Share2,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  Locale,
  MilestoneRecord,
  StoryListItem,
  WitnessSummary,
} from '../types';
import {
  eraLabel,
  formatArchivalDate,
  shortHash,
  shortWallet,
  slugifyWitnessName,
  storyLanguageLabel,
} from '../types';
import { COPY } from '../i18n';
import { authFetch } from '../lib/firebase';
import { downloadCertificateAsPng } from '../lib/certificate-canvas';

interface WitnessProfileViewProps {
  walletAddress: string;
  locale: Locale;
  user: User | null;
  ownedWallets: string[];
  onBack: () => void;
  onOpenStory: (storyId: string) => void;
  onOpenWitness: (walletAddress: string) => void;
  onRefreshAccount: () => Promise<void>;
}

interface WitnessDetailResponse {
  witness: WitnessSummary;
  stories: StoryListItem[];
  milestones: MilestoneRecord[];
  inviter: {
    walletAddress: string;
    displayName: string;
    eraBadge: string;
    city: string;
    country: string;
    verifiedAt: string | null;
  } | null;
  invitees: {
    walletAddress: string;
    displayName: string;
    eraBadge: string;
    city: string;
    country: string;
    miningStartDate: string;
    verifiedAt: string | null;
    inviteClaimDisputed?: boolean;
    inviteClaimDisputedReason?: string | null;
  }[];
}

export function WitnessProfileView({
  walletAddress,
  locale,
  user,
  ownedWallets,
  onBack,
  onOpenStory,
  onOpenWitness,
  onRefreshAccount,
}: WitnessProfileViewProps) {
  const t = COPY[locale];
  const [data, setData] = useState<WitnessDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [horizonNote, setHorizonNote] = useState<string | null>(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Report Witness profile state
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');

  // Searchable "Invited by" selector
  const [inviterSearch, setInviterSearch] = useState('');
  const [inviterCandidates, setInviterCandidates] = useState<WitnessSummary[]>([]);

  // Add personal milestone form (owner)
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [milestoneForm, setMilestoneForm] = useState({
    type: 'first_merchant',
    date: new Date().toISOString().slice(0, 10),
    note: '',
  });

  const [form, setForm] = useState({
    displayName: '',
    country: '',
    city: '',
    miningStartDate: '',
    invitedByWallet: '',
    kycYear: '',
    migrationDate: '',
    firstPhone: '',
    firstTransactionStory: '',
    bio: '',
    legacyContact: '',
  });

  const loadWitness = async () => {
    setLoading(true);
    setError(null);
    setHorizonNote(null);
    try {
      const resp = await fetch(`/api/witnesses/${encodeURIComponent(walletAddress)}`);
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (resp.status === 404 && body.horizon?.exists) {
          setHorizonNote(
            `This public address exists on the Pi ledger (sequence ${body.horizon.sequence ?? 'active'}), but has not claimed a SAKSI-19 archival profile yet.`,
          );
        }
        throw new Error(body.error ?? 'Witness record not found.');
      }
      setData(body as WitnessDetailResponse);
      const w = body.witness as WitnessSummary;
      setForm({
        displayName: w.displayName,
        country: w.country,
        city: w.city,
        miningStartDate: w.miningStartDate,
        invitedByWallet: w.invitedByWallet ?? '',
        kycYear: w.kycYear ? String(w.kycYear) : '',
        migrationDate: w.migrationDate ?? '',
        firstPhone: w.firstPhone ?? '',
        firstTransactionStory: w.firstTransactionStory ?? '',
        bio: w.bio ?? '',
        legacyContact: w.legacyContact ?? '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Witness record.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWitness();
  }, [walletAddress]);

  // Search verified Witnesses for "Invited by" autocomplete
  useEffect(() => {
    if (!editing || inviterSearch.trim().length < 2) {
      setInviterCandidates([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(
          `/api/witnesses?verifiedOnly=true&q=${encodeURIComponent(inviterSearch.trim())}`,
        );
        if (!resp.ok) return;
        const body = (await resp.json()) as { witnesses: WitnessSummary[] };
        setInviterCandidates(
          (body.witnesses ?? []).filter((c) => c.walletAddress !== walletAddress).slice(0, 6),
        );
      } catch {
        // Ignore transient lookup error
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [editing, inviterSearch, walletAddress]);

  const isOwner = Boolean(user && ownedWallets.includes(walletAddress));
  const certUrl = `/api/witnesses/${encodeURIComponent(walletAddress)}/certificate.svg`;
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?view=witness&wallet=${encodeURIComponent(walletAddress)}`
      : `/?view=witness&wallet=${encodeURIComponent(walletAddress)}`;

  const handleDownloadPng = async () => {
    setPngBusy(true);
    const slug = slugifyWitnessName(data?.witness.displayName ?? 'pioneer');
    try {
      await downloadCertificateAsPng(certUrl, `saksi19-akta-${slug}.png`);
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setPngBusy(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setSaveFeedback('Clipboard access unavailable. Copy the URL from your address bar.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveFeedback(null);
    try {
      const resp = await authFetch(`/api/witnesses/${encodeURIComponent(walletAddress)}`, {
        method: 'PUT',
        body: JSON.stringify({
          displayName: form.displayName,
          country: form.country,
          city: form.city,
          miningStartDate: form.miningStartDate,
          invitedByWallet: form.invitedByWallet.trim() || null,
          kycYear: form.kycYear ? Number(form.kycYear) : null,
          migrationDate: form.migrationDate.trim() || null,
          firstPhone: form.firstPhone.trim() || null,
          firstTransactionStory: form.firstTransactionStory.trim() || null,
          bio: form.bio.trim() || null,
          legacyContact: form.legacyContact.trim() || null,
        }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Profile update failed.');
      setEditing(false);
      setInviterSearch('');
      setInviterCandidates([]);
      setSaveFeedback('Witness profile updated and certificate refreshed.');
      await loadWitness();
      await onRefreshAccount();
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleInviteDispute = async (inviteeWallet: string, action: 'dispute' | 'remove') => {
    setSaveFeedback(null);
    try {
      const resp = await authFetch(
        `/api/witnesses/${encodeURIComponent(inviteeWallet)}/invite-dispute`,
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            reason:
              action === 'remove'
                ? 'Removed by named inviter.'
                : 'Disputed by named inviter.',
          }),
        },
      );
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Unable to update claim.');
      setSaveFeedback(
        action === 'remove'
          ? 'Invitation claim removed and recorded in the audit log.'
          : 'Invitation claim marked as disputed and recorded in the audit log.',
      );
      await loadWitness();
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleReportWitness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    try {
      const resp = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'witness',
          targetId: walletAddress,
          reason: reportReason.trim(),
        }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Could not file report.');
      setReporting(false);
      setReportReason('');
      setSaveFeedback('Profile report recorded in the moderation queue and public audit log.');
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Report failed.');
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveFeedback(null);
    try {
      const resp = await authFetch(
        `/api/witnesses/${encodeURIComponent(walletAddress)}/milestones`,
        {
          method: 'POST',
          body: JSON.stringify(milestoneForm),
        },
      );
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Could not add milestone.');
      setShowMilestoneForm(false);
      setMilestoneForm({
        type: 'first_merchant',
        date: new Date().toISOString().slice(0, 10),
        note: '',
      });
      setSaveFeedback('Personal milestone added to timeline.');
      await loadWitness();
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Milestone save failed.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[var(--ink-muted)]">
        Loading Witness profile and generating Akta Pioneer…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--accent-pi)] hover:underline cursor-pointer no-print"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Archive
        </button>
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-2">
          <p className="font-mono text-xs break-all text-[var(--ink-muted)]">
            {walletAddress}
          </p>
          <p className="text-sm text-[var(--ink-primary)]">{error ?? 'Record not found.'}</p>
          {horizonNote && (
            <p className="text-xs text-[var(--accent-gold)] pt-1">{horizonNote}</p>
          )}
        </div>
      </div>
    );
  }

  const { witness, stories, milestones, inviter, invitees } = data;
  const shareBase = locale === 'id' ? t.shareTextId : t.shareTextEn;
  const shareText = `${shareBase}\nCode can be copied. Verified memory cannot.`;
  const fullShareText = `${shareText}\n${shareUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(fullShareText)}`;
  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4 no-print">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Archive
        </button>
        <div className="flex flex-wrap items-center gap-2.5">
          {isOwner && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[var(--border-strong)] cursor-pointer hover:bg-[var(--bg-surface)]"
            >
              <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
              {editing ? 'Cancel Edit' : 'Edit Profile'}
            </button>
          )}
          <a
            href={`${certUrl}?download=1`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[var(--border-strong)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.downloadCertificateSvg}
          </a>
          <button
            type="button"
            disabled={pngBusy}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] cursor-pointer hover:opacity-90 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {pngBusy ? 'Rendering…' : t.downloadCertificatePng}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[var(--border-strong)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            {t.printCertificate}
          </button>
          <button
            type="button"
            onClick={() => setReporting((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            {t.reportWitness}
          </button>
        </div>
      </div>

      {saveFeedback && (
        <div className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm no-print">
          {saveFeedback}
        </div>
      )}

      {reporting && (
        <form
          onSubmit={handleReportWitness}
          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3 max-w-xl no-print"
        >
          <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
            {t.reportWitness}
          </h3>
          <textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            rows={3}
            required
            placeholder="Describe impersonation, spam, or archival concern…"
            className="w-full p-3 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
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

      {/* Printable Akta Pioneer Certificate Preview + Share Bar */}
      <section className="print-only-frame space-y-4">
        <div className="border border-[var(--border-hairline)] bg-[#FCFBF7] overflow-hidden shadow-sm">
          <img
            src={certUrl}
            alt={`Akta Pioneer Certificate for ${witness.displayName}`}
            className="w-full h-auto block"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 no-print">
          <p className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-2">
            <span className="text-[var(--accent-pi)] font-medium">
              {eraLabel(witness.eraBadge)}
            </span>
            <span aria-hidden="true">&middot;</span>
            <span className="font-mono tabular-nums">
              {shortWallet(witness.walletAddress)}
            </span>
            <span aria-hidden="true">&middot;</span>
            {witness.verifiedAt ? (
              <span className="inline-flex items-center gap-1 text-[var(--accent-gold)]">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t.verifiedLabel} ({formatArchivalDate(witness.verifiedAt)})
              </span>
            ) : (
              <span>Unverified</span>
            )}
            <span aria-hidden="true">&middot;</span>
            <span>{stories.length} stories</span>
            {witness.isSeededExample && (
              <>
                <span aria-hidden="true">&middot;</span>
                <span>{t.exemplarNote}</span>
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-[var(--ink-muted)] mr-1">
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              Share:
            </span>
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] cursor-pointer"
            >
              <Copy className="w-3 h-3" aria-hidden="true" />
              {copiedLink ? t.shareCopied : t.shareCopyLink}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)]"
            >
              WhatsApp
            </a>
            <a
              href={xShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)]"
            >
              X
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)]"
            >
              Telegram
            </a>
          </div>
        </div>
      </section>

      {/* Owner Edit Form */}
      {editing && isOwner && (
        <form
          onSubmit={handleSaveProfile}
          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4 no-print"
        >
          <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
            Update Witness Record
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <input
              type="text"
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              required
              placeholder="Display name"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              required
              placeholder="City"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="text"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              required
              placeholder="Country"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="date"
              value={form.miningStartDate}
              onChange={(e) => setForm({ ...form, miningStartDate: e.target.value })}
              required
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="number"
              value={form.kycYear}
              onChange={(e) => setForm({ ...form, kycYear: e.target.value })}
              placeholder="KYC year (e.g. 2022)"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="date"
              value={form.migrationDate}
              onChange={(e) => setForm({ ...form, migrationDate: e.target.value })}
              placeholder="Migration date"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="text"
              value={form.firstPhone}
              onChange={(e) => setForm({ ...form, firstPhone: e.target.value })}
              placeholder="First mining phone"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="text"
              value={form.legacyContact}
              onChange={(e) => setForm({ ...form, legacyContact: e.target.value })}
              placeholder="Legacy contact (Warisan Ingatan)"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <div className="relative">
              <input
                type="text"
                value={inviterSearch || form.invitedByWallet}
                onChange={(e) => {
                  const val = e.target.value;
                  setInviterSearch(val);
                  if (/^G[A-Z2-7]{55}$/.test(val.trim()) || val.trim() === '') {
                    setForm({ ...form, invitedByWallet: val.trim() });
                  }
                }}
                placeholder="Search verified inviter (name or G...)"
                className="w-full px-3 py-2 font-mono text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
              />
              {inviterCandidates.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-lg divide-y divide-[var(--border-hairline)]">
                  {inviterCandidates.map((c) => (
                    <li key={c.walletAddress}>
                      <button
                        type="button"
                        onClick={() => {
                          setForm({ ...form, invitedByWallet: c.walletAddress });
                          setInviterSearch(c.walletAddress);
                          setInviterCandidates([]);
                        }}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-[var(--bg-surface)] cursor-pointer flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-medium">{c.displayName}</span>
                        <span className="font-mono text-[var(--ink-muted)] shrink-0">
                          {shortWallet(c.walletAddress)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <textarea
            value={form.firstTransactionStory}
            onChange={(e) => setForm({ ...form, firstTransactionStory: e.target.value })}
            rows={3}
            placeholder="First transaction story"
            className="w-full px-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-sm font-medium cursor-pointer"
          >
            Save Witness Record
          </button>
        </form>
      )}

      {/* Museum Accession Metadata Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 no-print">
        <section className="lg:col-span-7 space-y-6">
          <h2 className="font-display text-3xl font-semibold text-[var(--ink-primary)] border-b border-[var(--border-hairline)] pb-3">
            Archival Dossier
          </h2>
          <dl className="divide-y divide-[var(--border-hairline)] text-sm">
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-[var(--ink-muted)]">Public Wallet</dt>
              <dd className="sm:col-span-2 font-mono text-xs break-all text-[var(--ink-primary)]">
                {witness.walletAddress}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-[var(--ink-muted)]">Era Badge</dt>
              <dd className="sm:col-span-2 text-[var(--accent-pi)] font-medium">
                {eraLabel(witness.eraBadge)}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-[var(--ink-muted)]">Location (City Level)</dt>
              <dd className="sm:col-span-2 text-[var(--ink-primary)]">
                {witness.city}, {witness.country}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-[var(--ink-muted)]">First Mining Device</dt>
              <dd className="sm:col-span-2 text-[var(--ink-primary)]">
                {witness.firstPhone ?? '—'}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-[var(--ink-muted)]">First Transaction Memory</dt>
              <dd className="sm:col-span-2 text-[var(--ink-secondary)] leading-relaxed">
                {witness.firstTransactionStory ?? '—'}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-[var(--ink-muted)]">Legacy Contact</dt>
              <dd className="sm:col-span-2 text-[var(--ink-primary)]">
                {witness.legacyContact ?? 'Not designated'}
              </dd>
            </div>
            {witness.verificationTxHash && (
              <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <dt className="text-[var(--ink-muted)]">Proof Transaction</dt>
                <dd className="sm:col-span-2 font-mono text-xs break-all text-[var(--ink-muted)]">
                  {witness.verificationTxHash}
                </dd>
              </div>
            )}
          </dl>

          {/* Stories by Witness */}
          <div className="pt-4 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              Preserved Stories ({stories.length})
            </h3>
            {stories.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">
                No published stories recorded for this wallet yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                {stories.map((s) => (
                  <article key={s.id} className="py-4 space-y-1">
                    <button
                      type="button"
                      onClick={() => onOpenStory(s.id)}
                      className="font-display text-2xl font-semibold text-left text-[var(--ink-primary)] hover:text-[var(--accent-pi)] cursor-pointer"
                    >
                      {s.title}
                    </button>
                    <p className="text-xs text-[var(--ink-muted)] font-mono">
                      {eraLabel(s.eraTag)} · {storyLanguageLabel(s.language)} · {formatArchivalDate(s.createdAt)} · v{s.currentVersion} · {shortHash(s.latestHash)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Lineage & Personal Milestones */}
        <aside className="lg:col-span-5 space-y-8">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>Invitation Lineage (Silsilah)</span>
            </div>

            <dl className="grid grid-cols-3 gap-2 border-t border-b border-[var(--border-hairline)] py-3 text-center tabular-nums">
              <div>
                <dt className="text-[11px] text-[var(--ink-muted)]">{t.generation}</dt>
                <dd className="font-mono text-sm font-semibold">Gen {witness.generation ?? 1}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--ink-muted)]">{t.ancestors}</dt>
                <dd className="font-mono text-sm font-semibold">{witness.ancestorCount ?? 0}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--ink-muted)]">{t.descendants}</dt>
                <dd className="font-mono text-sm font-semibold">{witness.descendantCount ?? 0}</dd>
              </div>
            </dl>

            <div className="text-sm space-y-1">
              <p className="text-xs text-[var(--ink-muted)]">Invited By</p>
              {inviter ? (
                <button
                  type="button"
                  onClick={() => onOpenWitness(inviter.walletAddress)}
                  className="font-medium text-[var(--accent-pi)] hover:underline cursor-pointer text-left"
                >
                  {inviter.displayName} ({eraLabel(inviter.eraBadge)})
                </button>
              ) : (
                <p className="text-[var(--ink-secondary)]">Root Pioneer (no inviter recorded)</p>
              )}
              {witness.inviteClaimDisputed && (
                <p className="text-xs text-red-700 dark:text-red-400">
                  Disputed by named inviter.
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
              <p className="text-xs text-[var(--ink-muted)]">
                Verified Invitees ({invitees.length})
              </p>
              {invitees.length === 0 ? (
                <p className="text-xs text-[var(--ink-secondary)]">None linked yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {invitees.map((inv) => (
                    <li key={inv.walletAddress} className="text-sm space-y-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenWitness(inv.walletAddress)}
                          className="text-[var(--ink-primary)] hover:text-[var(--accent-pi)] cursor-pointer text-left"
                        >
                          {inv.displayName}
                          {inv.inviteClaimDisputed && (
                            <span className="ml-1.5 text-[11px] text-red-700 dark:text-red-400">
                              (disputed)
                            </span>
                          )}
                        </button>
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {shortWallet(inv.walletAddress)}
                        </span>
                      </div>
                      {isOwner && (
                        <div className="flex gap-2 text-[11px]">
                          {!inv.inviteClaimDisputed && (
                            <button
                              type="button"
                              onClick={() => void handleInviteDispute(inv.walletAddress, 'dispute')}
                              className="text-[var(--accent-gold)] hover:underline cursor-pointer"
                            >
                              {t.disputeClaim}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleInviteDispute(inv.walletAddress, 'remove')}
                            className="text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            {t.removeClaim}
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="border border-[var(--border-hairline)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
                Personal Timeline
              </p>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setShowMilestoneForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-[var(--accent-pi)] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add
                </button>
              )}
            </div>

            {showMilestoneForm && isOwner && (
              <form onSubmit={handleAddMilestone} className="space-y-2.5 text-xs bg-[var(--bg-surface)] p-3 border border-[var(--border-hairline)]">
                <select
                  value={milestoneForm.type}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, type: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                >
                  <option value="mining_start">First Mining</option>
                  <option value="kyc_verified">KYC Verified</option>
                  <option value="migration">Mainnet Migration</option>
                  <option value="first_tx">First Transaction</option>
                  <option value="first_merchant">First Merchant Purchase</option>
                  <option value="meetup">Community Meetup</option>
                  <option value="custom">Custom Milestone</option>
                </select>
                <input
                  type="date"
                  required
                  value={milestoneForm.date}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, date: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                />
                <input
                  type="text"
                  required
                  value={milestoneForm.note}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, note: e.target.value })}
                  placeholder="Describe this personal milestone…"
                  className="w-full px-2.5 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] font-medium cursor-pointer"
                >
                  Save Milestone
                </button>
              </form>
            )}

            {milestones.length === 0 ? (
              <p className="text-xs text-[var(--ink-secondary)]">No milestones logged yet.</p>
            ) : (
              <ol className="space-y-3 divide-y divide-[var(--border-hairline)]">
                {milestones.map((m) => (
                  <li key={m.id} className="pt-3 first:pt-0 text-sm">
                    <p className="font-mono text-xs text-[var(--accent-pi)] tabular-nums">
                      {m.date} · {m.type.replace(/_/g, ' ')}
                    </p>
                    <p className="text-[var(--ink-primary)] mt-0.5">{m.note}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
