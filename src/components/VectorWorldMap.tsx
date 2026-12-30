import { useMemo, useState } from 'react';

export interface VectorMapCluster {
  city: string;
  country: string;
  coordinates: [number, number] | null;
  witnessCount: number;
  earliestYear: number;
}

export interface VectorMapMerchant {
  id: string;
  name: string;
  category: string;
  city: string;
  country: string;
  yearAccepted: number;
  description: string;
  coordinates: [number, number] | null;
}

interface VectorWorldMapProps {
  clusters: VectorMapCluster[];
  merchants: VectorMapMerchant[];
  selectedYear: number;
}

const WIDTH = 1000;
const HEIGHT = 500;

function project([lng, lat]: [number, number]): [number, number] {
  const x = ((lng + 180) / 360) * WIDTH;
  const y = ((90 - lat) / 180) * HEIGHT;
  return [x, y];
}

// Simplified Natural Earth-style continental silhouettes (equirectangular 1000x500)
const LAND_PATHS: string[] = [
  // North America + Central America
  'M 65,92 L 105,68 L 160,62 L 222,70 L 258,88 L 288,108 L 308,132 L 290,148 L 270,152 L 256,170 L 238,180 L 225,198 L 218,214 L 226,225 L 245,235 L 248,246 L 234,244 L 215,228 L 195,212 L 178,195 L 154,180 L 146,162 L 128,142 L 105,126 L 80,118 L 62,108 Z',
  // Greenland
  'M 342,40 L 392,32 L 425,44 L 415,68 L 385,84 L 352,78 L 336,58 Z',
  // Caribbean hint
  'M 262,196 L 286,196 L 292,202 L 268,204 Z',
  // South America
  'M 278,244 L 315,248 L 350,264 L 382,286 L 396,312 L 384,344 L 366,374 L 348,404 L 330,432 L 315,446 L 304,432 L 302,398 L 296,368 L 284,338 L 272,306 L 268,274 Z',
  // Europe (mainland)
  'M 472,148 L 480,126 L 498,112 L 518,98 L 542,84 L 566,86 L 580,104 L 575,126 L 568,140 L 548,148 L 536,162 L 520,164 L 502,158 L 484,158 Z',
  // UK & Ireland
  'M 474,108 L 486,104 L 490,122 L 476,126 Z',
  // Scandinavia
  'M 518,96 L 534,68 L 558,64 L 568,82 L 550,94 L 536,100 Z',
  // Africa
  'M 468,176 L 512,166 L 556,172 L 584,192 L 608,218 L 622,248 L 610,278 L 598,312 L 584,348 L 562,380 L 538,386 L 522,360 L 516,322 L 508,288 L 488,266 L 462,250 L 452,224 L 458,198 Z',
  // Madagascar
  'M 622,318 L 632,314 L 634,348 L 620,352 Z',
  // Eurasia / Russia / Middle East / Central Asia / India / China
  'M 564,142 L 576,104 L 605,74 L 662,62 L 734,60 L 808,68 L 876,82 L 918,100 L 902,126 L 876,136 L 848,154 L 832,174 L 818,198 L 798,214 L 774,224 L 758,208 L 742,202 L 722,222 L 712,242 L 700,224 L 686,204 L 664,198 L 642,216 L 622,222 L 606,206 L 592,186 L 572,174 L 558,158 Z',
  // Japan
  'M 868,148 L 882,140 L 888,162 L 874,174 Z',
  // Vietnam / Indochina peninsula
  'M 776,206 L 796,206 L 804,228 L 794,244 L 780,236 L 774,218 Z',
  // Malay Peninsula
  'M 776,238 L 786,242 L 788,258 L 778,258 Z',
  // Sumatra
  'M 760,256 L 776,266 L 790,282 L 782,288 L 764,274 Z',
  // Java
  'M 792,288 L 824,290 L 826,296 L 792,294 Z',
  // Borneo
  'M 800,252 L 822,250 L 826,272 L 804,274 Z',
  // Sulawesi
  'M 832,262 L 844,264 L 842,280 L 832,276 Z',
  // Papua / New Guinea
  'M 864,274 L 896,280 L 900,294 L 866,288 Z',
  // Philippines
  'M 828,214 L 842,214 L 846,238 L 832,240 Z',
  // Sri Lanka
  'M 720,242 L 728,244 L 726,252 L 718,250 Z',
  // Australia
  'M 812,324 L 856,312 L 896,324 L 916,356 L 902,388 L 864,398 L 826,386 L 802,358 Z',
  // New Zealand
  'M 936,396 L 948,392 L 952,418 L 938,424 Z',
  // Taiwan
  'M 838,194 L 844,194 L 842,206 L 836,204 Z',
];

export function VectorWorldMap({
  clusters,
  merchants,
  selectedYear,
}: VectorWorldMapProps) {
  const [selectedInfo, setSelectedInfo] = useState<{
    title: string;
    detail: string;
  } | null>(null);

  const projectedClusters = useMemo(
    () =>
      clusters
        .filter((c): c is VectorMapCluster & { coordinates: [number, number] } =>
          Boolean(c.coordinates),
        )
        .map((c) => ({ ...c, pt: project(c.coordinates) })),
    [clusters],
  );

  const projectedMerchants = useMemo(
    () =>
      merchants
        .filter((m): m is VectorMapMerchant & { coordinates: [number, number] } =>
          Boolean(m.coordinates),
        )
        .map((m) => ({ ...m, pt: project(m.coordinates) })),
    [merchants],
  );

  return (
    <div className="w-full h-[460px] flex flex-col bg-[#F1ECE2] dark:bg-[#0F1420] relative overflow-hidden">
      <div className="px-4 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)] bg-[var(--bg-surface)]/90">
        <span>SAKSI·19 Built-In Archival World Atlas · City-Level Only</span>
        <span className="tabular-nums">Through {selectedYear}</span>
      </div>

      <div className="flex-1 relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="World map of city-level Witness clusters and approved merchants"
          className="w-full h-full block"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Subtle lat/lng archival graticule */}
          <g className="stroke-[#1C1F26]/10 dark:stroke-[#F3EFE6]/10" strokeWidth="0.6">
            {[-60, -30, 0, 30, 60].map((lat) => {
              const [, y] = project([0, lat]);
              return (
                <line
                  key={`lat-${lat}`}
                  x1={0}
                  y1={y}
                  x2={WIDTH}
                  y2={y}
                  strokeDasharray={lat === 0 ? undefined : '3 5'}
                />
              );
            })}
            {[-120, -60, 0, 60, 120].map((lng) => {
              const [x] = project([lng, 0]);
              return <line key={`lng-${lng}`} x1={x} y1={0} x2={x} y2={HEIGHT} strokeDasharray="3 5" />;
            })}
          </g>

          {/* Continents */}
          <g className="fill-[#DFD7C6] stroke-[#B8AE9A] dark:fill-[#1D2538] dark:stroke-[#323E59]" strokeWidth="0.9">
            {LAND_PATHS.map((d, idx) => (
              <path key={idx} d={d} />
            ))}
          </g>

          {/* Approved Merchant / Warung Diamond Markers */}
          {projectedMerchants.map((m) => {
            const [x, y] = m.pt;
            return (
              <g
                key={m.id}
                transform={`translate(${x}, ${y})`}
                className="cursor-pointer"
                onClick={() =>
                  setSelectedInfo({
                    title: `${m.name} (${m.category})`,
                    detail: `${m.city}, ${m.country} · ${m.yearAccepted} — ${m.description}`,
                  })
                }
              >
                <rect
                  x={-5.5}
                  y={-5.5}
                  width={11}
                  height={11}
                  transform="rotate(45)"
                  fill="#8D6721"
                  stroke="#FCFBF7"
                  strokeWidth={1.6}
                />
              </g>
            );
          })}

          {/* City-level Witness Cluster Markers */}
          {projectedClusters.map((c) => {
            const [x, y] = c.pt;
            const r = Math.min(20, 9 + c.witnessCount * 2.1);
            return (
              <g
                key={`${c.city}-${c.country}`}
                transform={`translate(${x}, ${y})`}
                tabIndex={0}
                role="button"
                aria-label={`${c.city}, ${c.country}: ${c.witnessCount} Witness(es)`}
                className="cursor-pointer focus:outline-none"
                onClick={() =>
                  setSelectedInfo({
                    title: `${c.city}, ${c.country}`,
                    detail: `${c.witnessCount} verified Witness(es) · earliest mining year ${c.earliestYear}`,
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedInfo({
                      title: `${c.city}, ${c.country}`,
                      detail: `${c.witnessCount} verified Witness(es) · earliest mining year ${c.earliestYear}`,
                    });
                  }
                }}
              >
                <circle r={r + 4} fill="#5C2D91" fillOpacity="0.18" />
                <circle
                  r={r}
                  fill="#5C2D91"
                  stroke="#D5B05C"
                  strokeWidth="2"
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {c.witnessCount}
                </text>
              </g>
            );
          })}
        </svg>

        {selectedInfo && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)]/95 backdrop-blur-sm px-4 py-3 text-xs shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-sm text-[var(--ink-primary)]">
                  {selectedInfo.title}
                </p>
                <p className="text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
                  {selectedInfo.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInfo(null)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                aria-label="Close pin details"
              >
                &times;
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 flex flex-wrap items-center gap-4 text-[11px] text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#5C2D91] border border-[#D5B05C]" aria-hidden="true" />
          City Witness Cluster
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rotate-45 bg-[#8D6721] inline-block" aria-hidden="true" />
          Approved Merchant / Warung
        </span>
      </div>
    </div>
  );
}
