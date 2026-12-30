import { useEffect, useState } from 'react';
import { CheckCircle2, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AuditLogRecord, Locale, MerkleRootRecord } from '../types';
import { formatArchivalDate, shortHash } from '../types';
import { COPY } from '../i18n';
import { authFetch } from '../lib/firebase';

interface TransparencyLedgerProps {
  locale: Locale;
  user: User | null;
}

interface TransparencyPayload {
  merkleRoots: MerkleRootRecord[];
  auditLogs: AuditLogRecord[];
  ed25519PublicKeyPem: string;
}

export function TransparencyLedger({ locale, user }: TransparencyLedgerProps) {
  const t = COPY[locale];
  const [data, setData] = useState<TransparencyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sealing, setSealing] = useState(false);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const loadLedger = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/transparency');
      if (!resp.ok) throw new Error('Unable to load transparency ledger.');
      setData((await resp.json()) as TransparencyPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ledger fetch failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLedger();
  }, []);

  const handleSealToday = async () => {
    setSealing(true);
    setError(null);
    try {
      const resp = await authFetch('/api/transparency/recompute', { method: 'POST' });
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        throw new Error(body.error ?? 'Could not seal Merkle root.');
      }
      await loadLedger();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Seal failed.');
    } finally {
      setSealing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs tracking-[0.14em] uppercase text-[var(--accent-pi)] font-medium">
            Public Transparency Log
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)]">
            Daily Merkle Roots &amp; Audit Ledger
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Every published story hash is sealed into a binary SHA-256 Merkle tree and signed with the archive’s Ed25519 key. Anyone may export the full JSON snapshot to mirror and verify independently.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {user && (
            <button
              type="button"
              onClick={handleSealToday}
              disabled={sealing}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-md border border-[var(--border-strong)] cursor-pointer hover:bg-[var(--bg-surface)] disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${sealing ? 'animate-spin' : ''}`} aria-hidden="true" />
              Seal Today’s Root
            </button>
          )}
          <a
            href="/api/export/snapshot"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-md bg-[var(--ink-primary)] text-[var(--bg-canvas)] hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.exportSnapshot}
          </a>
        </div>
      </div>

      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}

      {loading ? (
        <p className="py-12 text-center text-sm text-[var(--ink-muted)]">Verifying signatures…</p>
      ) : data ? (
        <div className="space-y-12">
          {/* Merkle Root Table */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              Signed Daily Roots
            </h2>
            <div className="overflow-x-auto border border-[var(--border-hairline)]">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Root Hash (SHA-256)</th>
                    <th className="py-3 px-4 font-medium">Stories</th>
                    <th className="py-3 px-4 font-medium">Ed25519 Signature</th>
                    <th className="py-3 px-4 font-medium text-right">Leaves</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {data.merkleRoots.map((root) => (
                    <tr key={root.date} className="align-top">
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        {root.date}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs break-all text-[var(--ink-primary)]">
                        {root.rootHash}
                        {expandedDate === root.date && root.leaves && (
                          <div className="mt-3 pt-2 border-t border-[var(--border-hairline)] space-y-1 text-[10px] text-[var(--ink-muted)]">
                            {root.leaves.map((leaf, i) => (
                              <div key={i}>
                                #{i + 1}: {leaf}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums">
                        {root.storyCount}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[var(--accent-gold)]">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {root.signatureValid ? 'Signature Valid' : 'Check Key'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDate(expandedDate === root.date ? null : root.date)
                          }
                          className="text-xs text-[var(--accent-pi)] hover:underline cursor-pointer"
                        >
                          {expandedDate === root.date ? 'Hide' : 'Inspect'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Archive Ed25519 Public Key */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[var(--ink-muted)]">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-gold)]" aria-hidden="true" />
              <span>Archive Ed25519 Public Verification Key</span>
            </div>
            <pre className="font-mono text-[11px] leading-relaxed overflow-x-auto text-[var(--ink-primary)] pt-1">
              {data.ed25519PublicKeyPem}
            </pre>
          </section>

          {/* Public Audit Log */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              Public Audit Log
            </h2>
            <div className="border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
              {data.auditLogs.length === 0 ? (
                <p className="p-6 text-sm text-[var(--ink-muted)]">No audit events recorded yet.</p>
              ) : (
                data.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 text-xs"
                  >
                    <span className="md:col-span-2 font-mono text-[var(--ink-muted)] tabular-nums">
                      {formatArchivalDate(log.createdAt)}
                    </span>
                    <span className="md:col-span-3 font-medium text-[var(--ink-primary)]">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    <span className="md:col-span-3 font-mono text-[var(--accent-pi)] break-all">
                      {log.target.length > 28 ? shortHash(log.target) : log.target}
                    </span>
                    <span className="md:col-span-4 text-[var(--ink-secondary)]">
                      {log.details ?? log.actor}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
