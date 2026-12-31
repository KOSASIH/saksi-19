import { useEffect, useRef, useState } from 'react';
import { Globe, Pause, Play, Store } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Locale, WitnessSummary } from '../types';
import { COPY } from '../i18n';
import { authFetch } from '../lib/firebase';
import {
  VectorWorldMap,
  type VectorMapCluster,
  type VectorMapMerchant,
} from './VectorWorldMap';

interface LivingMapProps {
  locale: Locale;
  dataSaver: boolean;
  user: User | null;
  ownedWitnesses: WitnessSummary[];
}

interface MapPayload {
  clusters: VectorMapCluster[];
  merchants: VectorMapMerchant[];
  countries: { country: string; count: number }[];
  yearlySeries: Record<number, { witnesses: number; countries: number }>;
  totals: { witnesses: number; countries: number; merchants: number };
}

const MAX_YEAR = Math.max(2026, new Date().getFullYear());

export function LivingMap({
  locale,
  dataSaver,
  user,
  ownedWitnesses,
}: LivingMapProps) {
  const t = COPY[locale];
  const [selectedYear, setSelectedYear] = useState<number>(MAX_YEAR);
  const [playing, setPlaying] = useState(false);
  const [data, setData] = useState<MapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapMode, setMapMode] = useState<'vector' | 'tiles'>('tiles');
  const [tilesFailed, setTilesFailed] = useState(false);

  // Merchant submission state
  const [showSubmit, setShowSubmit] = useState(false);
  const [merchantForm, setMerchantForm] = useState({
    name: '',
    category: 'warung' as 'warung' | 'merchant' | 'meetup',
    city: '',
    country: '',
    yearAccepted: 2022,
    description: '',
    submittedByWallet: '',
  });
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  useEffect(() => {
    if (!merchantForm.submittedByWallet && ownedWitnesses[0]?.walletAddress) {
      setMerchantForm((prev) => ({
        ...prev,
        submittedByWallet: ownedWitnesses[0].walletAddress,
      }));
    }
  }, [ownedWitnesses, merchantForm.submittedByWallet]);

  // Fetch filtered map data by year
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch(`/api/map?year=${selectedYear}`);
        if (!resp.ok) throw new Error('Unable to load Living Map data.');
        setData((await resp.json()) as MapPayload);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Load failed.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [selectedYear]);

  // Time slider animation respecting prefers-reduced-motion & Data Saver
  useEffect(() => {
    if (!playing) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || dataSaver) {
      setPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setSelectedYear((prev) => {
        if (prev >= MAX_YEAR) {
          setPlaying(false);
          return MAX_YEAR;
        }
        return prev + 1;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [playing, dataSaver]);

  // Lazy-load MapLibre GL with fixed worker URL and free no-key OpenStreetMap standard tiles.
  // Automatically switches to built-in VectorWorldMap if live tiles fail to load within 4 seconds.
  useEffect(() => {
    if (dataSaver || mapMode !== 'tiles' || !mapContainerRef.current) return;
    let cancelled = false;
    let didLoad = false;
    let tileErrorCount = 0;

    const loadTimeout = window.setTimeout(() => {
      if (!cancelled && !didLoad) {
        setTilesFailed(true);
        setMapMode('vector');
      }
    }, 4000);

    const initMap = async () => {
      try {
        await import('maplibre-gl/dist/maplibre-gl.css');
        const maplibregl = await import('maplibre-gl');
        if (cancelled || !mapContainerRef.current) return;

        // Fix Vite dep pre-bundle worker 404 by pointing to our public worker script
        if (typeof maplibregl.setWorkerUrl === 'function') {
          maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
        }

        const isDark = document.documentElement.classList.contains('dark');

        const map = new maplibregl.Map({
          container: mapContainerRef.current,
          style: {
            version: 8,
            sources: {
              osm: {
                type: 'raster',
                tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
                tileSize: 256,
                attribution:
                  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
              },
            },
            layers: [
              {
                id: 'osm-layer',
                type: 'raster',
                source: 'osm',
                minzoom: 0,
                maxzoom: 19,
                paint: isDark
                  ? {
                      'raster-brightness-max': 0.72,
                      'raster-contrast': 0.15,
                      'raster-saturation': -0.45,
                    }
                  : {
                      'raster-saturation': -0.15,
                    },
              },
            ],
          },
          center: [85, 8],
          zoom: 1.55,
          attributionControl: { compact: true },
        });

        map.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          'top-right',
        );
        map.on('load', () => {
          didLoad = true;
          window.clearTimeout(loadTimeout);
          if (!cancelled) {
            setMapReady(true);
            setTilesFailed(false);
          }
        });
        map.on('error', () => {
          tileErrorCount += 1;
          if (!cancelled && tileErrorCount >= 2) {
            window.clearTimeout(loadTimeout);
            setTilesFailed(true);
            setMapMode('vector');
          }
        });

        mapInstanceRef.current = { map, lib: maplibregl };
      } catch {
        window.clearTimeout(loadTimeout);
        if (!cancelled) {
          setTilesFailed(true);
          setMapMode('vector');
        }
      }
    };

    void initMap();
    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (mapInstanceRef.current?.map) {
        mapInstanceRef.current.map.remove();
        mapInstanceRef.current = null;
      }
      setMapReady(false);
    };
  }, [dataSaver, mapMode]);

  // Sync city-level cluster markers & merchant markers onto MapLibre map
  useEffect(() => {
    if (mapMode !== 'tiles' || !mapReady || !data || !mapInstanceRef.current) return;
    const { map, lib } = mapInstanceRef.current;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const c of data.clusters) {
      if (!c.coordinates) continue;
      const el = document.createElement('div');
      const size = Math.min(44, 22 + c.witnessCount * 4);
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.borderRadius = '9999px';
      el.style.background = '#5C2D91';
      el.style.color = '#FFFFFF';
      el.style.border = '2px solid #D5B05C';
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.fontFamily = '"IBM Plex Mono", monospace';
      el.style.fontSize = '11px';
      el.style.fontWeight = '600';
      el.textContent = String(c.witnessCount);

      const popup = new lib.Popup({ offset: 14 }).setText(
        `${c.city}, ${c.country} — ${c.witnessCount} Witness(es) · earliest ${c.earliestYear}`,
      );

      const marker = new lib.Marker({ element: el })
        .setLngLat(c.coordinates)
        .setPopup(popup)
        .addTo(map);
      markersRef.current.push(marker);
    }

    for (const m of data.merchants) {
      if (!m.coordinates) continue;
      const el = document.createElement('div');
      el.style.width = '14px';
      el.style.height = '14px';
      el.style.borderRadius = '2px';
      el.style.background = '#8D6721';
      el.style.border = '2px solid #FCFBF7';
      el.style.transform = 'rotate(45deg)';

      const popup = new lib.Popup({ offset: 10 }).setText(
        `${m.name} (${m.category}) · ${m.city}, ${m.country} · ${m.yearAccepted}`,
      );
      const marker = new lib.Marker({ element: el })
        .setLngLat(m.coordinates)
        .setPopup(popup)
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [mapMode, mapReady, data]);

  const handleSubmitMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitBusy(true);
    setSubmitMsg(null);
    try {
      const resp = await authFetch('/api/map/markers', {
        method: 'POST',
        body: JSON.stringify(merchantForm),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error ?? 'Unable to submit marker.');
      setSubmitMsg(
        'Submitted to the admin moderation queue. Approved merchants appear on the Living Map automatically.',
      );
      setMerchantForm((prev) => ({
        ...prev,
        name: '',
        city: '',
        country: '',
        description: '',
      }));
      setShowSubmit(false);
    } catch (err) {
      setSubmitMsg(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitBusy(false);
    }
  };

  const seriesEntry = data?.yearlySeries[selectedYear];
  const hasVerifiedWallet = ownedWitnesses.some((w) => Boolean(w.verifiedAt));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs tracking-[0.14em] uppercase text-[var(--accent-pi)] font-medium">
            {t.mapKicker}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)] headline-balance">
            {t.mapTitle}
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
            {t.mapSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!dataSaver && (
            <div
              role="group"
              aria-label="Map style"
              className="inline-flex border border-[var(--border-hairline)] rounded-md overflow-hidden text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  setTilesFailed(false);
                  setMapMode('tiles');
                }}
                className={`px-3 py-1.5 cursor-pointer ${
                  mapMode === 'tiles'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)] font-medium'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                Live Tiles
              </button>
              <button
                type="button"
                onClick={() => setMapMode('vector')}
                className={`px-3 py-1.5 cursor-pointer ${
                  mapMode === 'vector'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)] font-medium'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                Vector Atlas
              </button>
            </div>
          )}

          {user && hasVerifiedWallet && (
            <button
              type="button"
              onClick={() => setShowSubmit((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-xs font-medium cursor-pointer shrink-0 hover:opacity-90"
            >
              <Store className="w-4 h-4" aria-hidden="true" />
              Submit Merchant / Warung
            </button>
          )}
        </div>
      </div>

      {/* Time Slider 2019 -> Present */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              disabled={dataSaver}
              onClick={() => {
                if (!playing && selectedYear >= MAX_YEAR) setSelectedYear(2019);
                setPlaying((p) => !p);
              }}
              aria-label={playing ? 'Pause timeline' : 'Play timeline'}
              className="p-2 border border-[var(--border-strong)] rounded-md bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer disabled:opacity-50"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <div>
              <p className="font-display text-3xl font-semibold tabular-nums leading-none">
                {selectedYear}
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Cumulative through end of {selectedYear}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums">
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Witnesses
              </span>
              <span className="font-display text-2xl font-semibold">
                {seriesEntry?.witnesses ?? data?.totals.witnesses ?? 0}
              </span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Countries
              </span>
              <span className="font-display text-2xl font-semibold">
                {seriesEntry?.countries ?? data?.totals.countries ?? 0}
              </span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Approved Merchants
              </span>
              <span className="font-display text-2xl font-semibold">
                {data?.totals.merchants ?? 0}
              </span>
            </div>
          </div>
        </div>

        <input
          type="range"
          min={2019}
          max={MAX_YEAR}
          step={1}
          value={selectedYear}
          onChange={(e) => {
            setPlaying(false);
            setSelectedYear(Number(e.target.value));
          }}
          aria-label="Filter archive map by year"
          className="w-full accent-[var(--accent-pi)] cursor-pointer"
        />
        <div className="flex justify-between font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
          <span>2019</span>
          <span>2021</span>
          <span>2023</span>
          <span>2025</span>
          <span>{MAX_YEAR}</span>
        </div>
      </div>

      {submitMsg && (
        <div className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--ink-primary)]">
          {submitMsg}
        </div>
      )}

      {/* Merchant Submission Form */}
      {showSubmit && user && hasVerifiedWallet && (
        <form
          onSubmit={handleSubmitMerchant}
          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <h2 className="font-display text-2xl font-semibold">
            Submit First Merchant or Warung (City Level Only)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <input
              type="text"
              required
              value={merchantForm.name}
              onChange={(e) => setMerchantForm({ ...merchantForm, name: e.target.value })}
              placeholder="Merchant / Warung name"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <select
              value={merchantForm.category}
              onChange={(e) =>
                setMerchantForm({
                  ...merchantForm,
                  category: e.target.value as 'warung' | 'merchant' | 'meetup',
                })
              }
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            >
              <option value="warung">Warung / Local Stall</option>
              <option value="merchant">Merchant / Shop</option>
              <option value="meetup">Community Meetup Spot</option>
            </select>
            <input
              type="number"
              min={2019}
              max={MAX_YEAR}
              required
              value={merchantForm.yearAccepted}
              onChange={(e) =>
                setMerchantForm({ ...merchantForm, yearAccepted: Number(e.target.value) })
              }
              placeholder="Year accepted"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="text"
              required
              value={merchantForm.city}
              onChange={(e) => setMerchantForm({ ...merchantForm, city: e.target.value })}
              placeholder="City (no street address)"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <input
              type="text"
              required
              value={merchantForm.country}
              onChange={(e) => setMerchantForm({ ...merchantForm, country: e.target.value })}
              placeholder="Country"
              className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            />
            <select
              value={merchantForm.submittedByWallet}
              onChange={(e) =>
                setMerchantForm({ ...merchantForm, submittedByWallet: e.target.value })
              }
              className="px-3 py-2 font-mono text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
            >
              {ownedWitnesses
                .filter((w) => Boolean(w.verifiedAt))
                .map((w) => (
                  <option key={w.walletAddress} value={w.walletAddress}>
                    {w.displayName} ({w.walletAddress.slice(0, 8)}…)
                  </option>
                ))}
            </select>
          </div>
          <textarea
            required
            rows={3}
            value={merchantForm.description}
            onChange={(e) =>
              setMerchantForm({ ...merchantForm, description: e.target.value })
            }
            placeholder="Brief history of what was traded and why this place matters to Pioneers…"
            className="w-full px-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md"
          />
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitBusy}
              className="px-5 py-2 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {submitBusy ? 'Submitting…' : 'Submit for Approval'}
            </button>
            <button
              type="button"
              onClick={() => setShowSubmit(false)}
              className="px-4 py-2 text-xs text-[var(--ink-secondary)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}

      {/* Map Canvas or Data Saver Country Table */}
      {dataSaver ? (
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--accent-pi)]">
            <Globe className="w-4 h-4" aria-hidden="true" />
            <span>{t.mapDataSaverNote}</span>
          </div>
          <table className="w-full text-sm border-t border-[var(--border-hairline)]">
            <thead className="text-xs uppercase tracking-wider text-[var(--ink-muted)] border-b border-[var(--border-hairline)]">
              <tr>
                <th className="py-2.5 text-left">Country</th>
                <th className="py-2.5 text-right">Witnesses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {(data?.countries ?? []).map((row) => (
                <tr key={row.country}>
                  <td className="py-2.5">{row.country}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden relative min-h-[460px]">
            {mapMode === 'tiles' ? (
              <div ref={mapContainerRef} className="w-full h-[460px]" />
            ) : (
              <VectorWorldMap
                clusters={data?.clusters ?? []}
                merchants={data?.merchants ?? []}
                selectedYear={selectedYear}
              />
            )}
            {tilesFailed && mapMode === 'vector' && (
              <p className="px-4 py-1.5 text-[11px] text-[var(--ink-muted)] border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                Live map tiles did not respond within 4 seconds — switched to built-in Vector Atlas. You can retry Live Tiles anytime using the toggle above.
              </p>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="border border-[var(--border-hairline)] p-5 space-y-3">
              <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                City Clusters ({data?.clusters.length ?? 0})
              </p>
              {loading && !data ? (
                <p className="text-xs text-[var(--ink-muted)]">Loading…</p>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)] text-sm max-h-[280px] overflow-y-auto">
                  {(data?.clusters ?? []).map((c) => (
                    <li
                      key={`${c.city}-${c.country}`}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <span>
                        {c.city}, <span className="text-[var(--ink-muted)]">{c.country}</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[var(--accent-pi)]">
                        {c.witnessCount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border border-[var(--border-hairline)] p-5 space-y-3">
              <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                Approved Merchants &amp; Warung ({data?.merchants.length ?? 0})
              </p>
              {(data?.merchants ?? []).length === 0 ? (
                <p className="text-xs text-[var(--ink-secondary)]">
                  No approved markers for this year yet.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)] text-xs space-y-2">
                  {(data?.merchants ?? []).map((m) => (
                    <li key={m.id} className="pt-2 first:pt-0 space-y-0.5">
                      <p className="font-medium text-sm text-[var(--ink-primary)]">
                        {m.name} · {m.yearAccepted}
                      </p>
                      <p className="text-[var(--ink-muted)]">
                        {m.category} · {m.city}, {m.country}
                      </p>
                      <p className="text-[var(--ink-secondary)]">{m.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
