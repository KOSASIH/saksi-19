import { useCallback, useEffect, useState } from 'react';
import { Check, Database, Download, ShieldAlert, Trash2, X } from 'lucide-react';
import type { AuditLogRecord, GlobalMilestoneRecord, Locale } from '../types';
import { ERA_OPTIONS, formatArchivalDate } from '../types';
import { COPY } from '../i18n';
import { authFetch } from '../lib/firebase';

interface AdminDashboardProps {
  locale: Locale;
}

interface AdminOverviewPayload {
  stats: {
    totalWitnesses: number;
    totalStories: number;
    totalCountries: number;
    verificationsToday: number;
    pendingReports: number;
    pendingMarkers: number;
  };
  reports: {
    id: string;
    targetType: string;
    targetId: string;
    reason: string;
    status: string;
    createdAt: string;
  }[];
  pendingMarkers: {
    id: string;
    name: string;
    category: string;
    city: string;
    country: string;
    yearAccepted: number;
    description: string;
    submittedByWallet: string;
    createdAt: string;
  }[];
  recentStories: {
    id: string;
    title: string;
    status: string;
    eraTag: string;
    walletAddress: string;
    createdAt: string;
  }[];
  recentAudit: AuditLogRecord[];
}

export function AdminDashboard({ locale }: AdminDashboardProps) {
  const t = COPY[locale];
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [milestones, setMilestones] = useState<GlobalMilestoneRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [mForm, setMForm] = useState({
    year: 2026,
    date: '2026-03-14',
    eraTag: 'Open Network Era 2026+',
    titleEn: '',
    titleId: '',
    descriptionEn: '',
    descriptionId: '',
    category: 'community' as 'protocol' | 'community' | 'migration',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovResp, tlResp] = await Promise.all([
        authFetch('/api/admin/overview'),
        fetch('/api/timeline'),
      ]);
      if (ovResp.status === 401 || ovResp.status === 403) {
        throw new Error('Access denied. Administrator email required.');
      }
      if (!ovResp.ok) throw new Error('Unable to load moderation console.');
      setOverview((await ovResp.json()) as AdminOverviewPayload);
      if (tlResp.ok) {
        const tlData = (await tlResp.json()) as { milestones: GlobalMilestoneRecord[] };
        setMilestones(tlData.milestones);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleReportAction = async (id: string, action: 'dismiss' | 'soft_delete') => {
    setFeedback(null);
    try {
      const resp = await authFetch(`/api/admin/reports/${encodeURIComponent(id)}`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (!resp.ok) {
        const b = await resp.json().catch(() => ({}));
        throw new Error(b.error ?? 'Failed to update report.');
      }
      setFeedback(`Report updated (${action}). Logged in public audit trail.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleMarkerAction = async (id: string, action: 'approve' | 'reject') => {
    setFeedback(null);
    try {
      const resp = await authFetch(`/api/admin/markers/${encodeURIComponent(id)}`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (!resp.ok) {
        const b = await resp.json().catch(() => ({}));
        throw new Error(b.error ?? 'Failed to update marker.');
      }
      setFeedback(`Merchant marker ${action}d.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleToggleStoryStatus = async (id: string, current: string) => {
    setFeedback(null);
    const nextStatus = current === 'published' ? 'removed' : 'published';
    try {
      const resp = await authFetch(`/api/admin/stories/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!resp.ok) throw new Error('Unable to update story status.');
      setFeedback(`Story marked ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const url = editingId
        ? `/api/admin/milestones/${encodeURIComponent(editingId)}`
        : '/api/admin/milestones';
      const resp = await authFetch(url, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(mForm),
      });
      if (!resp.ok) {
        const b = await resp.json().catch(() => ({}));
        throw new Error(b.error ?? 'Could not save milestone.');
      }
      setEditingId(null);
      setMForm({
        year: 2026,
        date: '2026-03-14',
        eraTag: 'Open Network Era 2026+',
        titleEn: '',
        titleId: '',
        descriptionEn: '',
        descriptionId: '',
        category: 'community',
      });
      setFeedback('Global timeline milestone saved.');
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleDeleteMilestone = async (id: string) => {
    try {
      const resp = await authFetch(`/api/admin/milestones/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!resp.ok) throw new Error('Unable to delete milestone.');
      setFeedback('Global milestone removed.');
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-sm text-[var(--ink-muted)]">
        Loading moderation console…
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="border border-red-300 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-6 flex items-start gap-3 text-sm text-red-800 dark:text-red-300">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{error ?? 'Administrator access required.'}</p>
        </div>
      </div>
    );
  }

  const handleExportBackup = async () => {
    setBackupBusy(true);
    setFeedback(null);
    try {
      const resp = await authFetch('/api/admin/export');
      if (!resp.ok) throw new Error('Unable to export archive backup.');
      const blob = await resp.blob();
      const dateStamp = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `saksi19-archive-backup-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback('Full archive backup JSON downloaded with SHA-256 integrity hash.');
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handlePurgeExamples = async () => {
    setFeedback(null);
    try {
      const resp = await authFetch('/api/admin/examples', { method: 'DELETE' });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Unable to remove example data.');
      setConfirmPurge(false);
      setFeedback(
        `Removed ${body.removedWitnesses ?? 0} EXAMPLE Witnesses and ${body.removedStories ?? 0} demo stories. Real records were untouched.`,
      );
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Purge failed.');
    }
  };

  const handleSeedExamples = async () => {
    setFeedback(null);
    try {
      const resp = await authFetch('/api/admin/examples/seed', { method: 'POST' });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Unable to seed example data.');
      setFeedback(
        `Insert-only seed added ${body.insertedWitnesses ?? 0} EXAMPLE Witnesses and ${body.insertedStories ?? 0} stories.`,
      );
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Seed failed.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-1">
          <p className="text-xs tracking-[0.14em] uppercase text-[var(--accent-pi)] font-medium">
            {t.adminKicker}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)]">
            {t.adminTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={backupBusy}
            onClick={() => void handleExportBackup()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] font-medium cursor-pointer hover:opacity-90 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {backupBusy ? 'Exporting…' : 'Export Full Backup (JSON)'}
          </button>
          <button
            type="button"
            onClick={() => void handleSeedExamples()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            Restore 12 Examples
          </button>
          {!confirmPurge ? (
            <button
              type="button"
              onClick={() => setConfirmPurge(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 font-medium cursor-pointer hover:bg-red-50/70 dark:hover:bg-red-950/30"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Remove Example Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-red-500 bg-red-50 dark:bg-red-950/40">
              <span className="text-red-800 dark:text-red-300">Purge EXAMPLE rows only?</span>
              <button
                type="button"
                onClick={() => void handlePurgeExamples()}
                className="px-2 py-1 rounded bg-red-700 text-white cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmPurge(false)}
                className="px-2 py-1 text-[var(--ink-secondary)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--ink-primary)]">
          {feedback}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 border-b border-[var(--border-hairline)] pb-8">
        {[
          { label: 'Witnesses', value: overview.stats.totalWitnesses },
          { label: 'Stories', value: overview.stats.totalStories },
          { label: 'Countries', value: overview.stats.totalCountries },
          { label: 'Verified Today', value: overview.stats.verificationsToday },
          { label: 'Open Reports', value: overview.stats.pendingReports },
          { label: 'Pending Markers', value: overview.stats.pendingMarkers },
        ].map((kpi) => (
          <div key={kpi.label}>
            <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              {kpi.label}
            </p>
            <p className="font-display text-3xl font-semibold tabular-nums mt-1">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Pending Reports & Merchant Markers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold">
            Moderation Queue — Reports ({overview.reports.length})
          </h2>
          {overview.reports.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">No open reports.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {overview.reports.map((r) => (
                <li key={r.id} className="py-4 space-y-2 text-xs">
                  <p className="font-mono text-[var(--ink-muted)]">
                    {r.targetType.toUpperCase()} · {r.targetId} · {formatArchivalDate(r.createdAt)}
                  </p>
                  <p className="text-sm text-[var(--ink-primary)]">{r.reason}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleReportAction(r.id, 'dismiss')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[var(--border-strong)] cursor-pointer hover:bg-[var(--bg-elevated)]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReportAction(r.id, 'soft_delete')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-red-700 text-white cursor-pointer hover:opacity-90"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Soft-Delete Target
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold">
            Pending Merchant Markers ({overview.pendingMarkers.length})
          </h2>
          {overview.pendingMarkers.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">No pending merchant markers.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {overview.pendingMarkers.map((m) => (
                <li key={m.id} className="py-4 space-y-2 text-xs">
                  <p className="text-sm font-medium text-[var(--ink-primary)]">
                    {m.name} · {m.category} ({m.yearAccepted})
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    {m.city}, {m.country} · by {m.submittedByWallet.slice(0, 10)}…
                  </p>
                  <p className="text-[var(--ink-secondary)]">{m.description}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleMarkerAction(m.id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMarkerAction(m.id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[var(--border-strong)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Global Timeline Milestones CRUD */}
      <section className="border border-[var(--border-hairline)] p-6 space-y-6">
        <h2 className="font-display text-2xl font-semibold">
          Global Timeline Milestones
        </h2>
        <form onSubmit={handleSaveMilestone} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-[var(--bg-surface)] p-4 border border-[var(--border-hairline)]">
          <input
            type="number"
            min={2019}
            max={2030}
            required
            value={mForm.year}
            onChange={(e) => setMForm({ ...mForm, year: Number(e.target.value) })}
            placeholder="Year"
            className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <input
            type="date"
            required
            value={mForm.date}
            onChange={(e) => setMForm({ ...mForm, date: e.target.value })}
            className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <select
            value={mForm.eraTag}
            onChange={(e) => setMForm({ ...mForm, eraTag: e.target.value })}
            className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          >
            {ERA_OPTIONS.map((era) => (
              <option key={era} value={era}>{era}</option>
            ))}
          </select>
          <select
            value={mForm.category}
            onChange={(e) =>
              setMForm({
                ...mForm,
                category: e.target.value as 'protocol' | 'community' | 'migration',
              })
            }
            className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          >
            <option value="protocol">Protocol</option>
            <option value="community">Community</option>
            <option value="migration">Migration</option>
          </select>
          <input
            type="text"
            required
            value={mForm.titleEn}
            onChange={(e) => setMForm({ ...mForm, titleEn: e.target.value })}
            placeholder="Title (English)"
            className="md:col-span-2 px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <input
            type="text"
            required
            value={mForm.titleId}
            onChange={(e) => setMForm({ ...mForm, titleId: e.target.value })}
            placeholder="Judul (Bahasa Indonesia)"
            className="md:col-span-2 px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <textarea
            required
            rows={2}
            value={mForm.descriptionEn}
            onChange={(e) => setMForm({ ...mForm, descriptionEn: e.target.value })}
            placeholder="Description (English)"
            className="md:col-span-2 px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <textarea
            required
            rows={2}
            value={mForm.descriptionId}
            onChange={(e) => setMForm({ ...mForm, descriptionId: e.target.value })}
            placeholder="Deskripsi (Bahasa Indonesia)"
            className="md:col-span-2 px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <div className="md:col-span-2 lg:col-span-4 flex gap-3">
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] font-medium cursor-pointer"
            >
              {editingId ? 'Update Milestone' : 'Add Global Milestone'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="px-4 py-2 text-[var(--ink-secondary)] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        <div className="divide-y divide-[var(--border-hairline)] text-xs">
          {milestones.map((m) => (
            <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium text-sm text-[var(--ink-primary)]">
                  {m.year} · {m.titleEn}
                </p>
                <p className="text-[var(--ink-muted)]">{m.eraTag} · {m.date}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(m.id);
                    setMForm({
                      year: m.year,
                      date: m.date,
                      eraTag: m.eraTag,
                      titleEn: m.titleEn,
                      titleId: m.titleId,
                      descriptionEn: m.descriptionEn,
                      descriptionId: m.descriptionId,
                      category: (m.category as 'protocol' | 'community' | 'migration') || 'community',
                    });
                  }}
                  className="px-3 py-1 border border-[var(--border-hairline)] rounded-md cursor-pointer hover:bg-[var(--bg-surface)]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteMilestone(m.id)}
                  className="px-3 py-1 text-red-700 dark:text-red-400 border border-[var(--border-hairline)] rounded-md cursor-pointer hover:bg-[var(--bg-surface)]"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Stories & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="border border-[var(--border-hairline)] p-6 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Recent Stories</h2>
          <div className="divide-y divide-[var(--border-hairline)] text-xs">
            {overview.recentStories.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-[var(--ink-primary)] truncate">{s.title}</p>
                  <p className="text-[var(--ink-muted)] font-mono">
                    {s.status.toUpperCase()} · {s.eraTag}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleStoryStatus(s.id, s.status)}
                  className="px-3 py-1 border border-[var(--border-strong)] rounded-md cursor-pointer shrink-0"
                >
                  {s.status === 'published' ? 'Soft-Delete' : 'Restore'}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-[var(--border-hairline)] p-6 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Public Audit Trail</h2>
          <ul className="divide-y divide-[var(--border-hairline)] text-xs font-mono">
            {overview.recentAudit.slice(0, 15).map((a) => (
              <li key={a.id} className="py-2 space-y-0.5">
                <p className="text-[var(--ink-primary)]">
                  {a.action} · {a.target}
                </p>
                <p className="text-[var(--ink-muted)]">
                  {a.actor} · {formatArchivalDate(a.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
