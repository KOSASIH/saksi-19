import { and, asc, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  globalMilestones,
  merchantMarkers,
  reports,
  stories,
  witnesses,
} from './schema.ts';
import { deriveEraBadge, generateId } from '../lib/crypto.ts';
import { resolveCityCentroid } from '../lib/city-centroids.ts';
import { recordAuditLog } from './archive.ts';

function dbErr(label: string, error: unknown): Error {
  console.error(`Phase 2 DB error (${label}):`, error);
  return new Error('Archive database request failed. Please try again shortly.', {
    cause: error,
  });
}

export async function getGenealogyGraphData() {
  try {
    const rows = await db
      .select({
        walletAddress: witnesses.walletAddress,
        displayName: witnesses.displayName,
        city: witnesses.city,
        country: witnesses.country,
        eraBadge: witnesses.eraBadge,
        miningStartDate: witnesses.miningStartDate,
        invitedByWallet: witnesses.invitedByWallet,
        inviteClaimDisputed: witnesses.inviteClaimDisputed,
        verifiedAt: witnesses.verifiedAt,
        isSeededExample: witnesses.isSeededExample,
      })
      .from(witnesses)
      .orderBy(asc(witnesses.miningStartDate));

    const byWallet = new Map(rows.map((r) => [r.walletAddress, r]));
    const childrenMap = new Map<string, string[]>();

    for (const r of rows) {
      if (
        r.invitedByWallet &&
        r.invitedByWallet !== r.walletAddress &&
        byWallet.has(r.invitedByWallet)
      ) {
        const list = childrenMap.get(r.invitedByWallet) ?? [];
        list.push(r.walletAddress);
        childrenMap.set(r.invitedByWallet, list);
      }
    }

    const ancestorCache = new Map<string, number>();
    const computeAncestors = (wallet: string, visiting = new Set<string>()): number => {
      if (ancestorCache.has(wallet)) return ancestorCache.get(wallet)!;
      if (visiting.has(wallet)) return 0;
      visiting.add(wallet);
      const node = byWallet.get(wallet);
      const parent = node?.invitedByWallet;
      if (!parent || parent === wallet || !byWallet.has(parent)) {
        ancestorCache.set(wallet, 0);
        return 0;
      }
      const val = 1 + computeAncestors(parent, visiting);
      ancestorCache.set(wallet, val);
      return val;
    };

    const descendantCache = new Map<string, number>();
    const computeDescendants = (wallet: string, visiting = new Set<string>()): number => {
      if (descendantCache.has(wallet)) return descendantCache.get(wallet)!;
      if (visiting.has(wallet)) return 0;
      visiting.add(wallet);
      const kids = childrenMap.get(wallet) ?? [];
      let total = 0;
      for (const k of kids) {
        total += 1 + computeDescendants(k, new Set(visiting));
      }
      descendantCache.set(wallet, total);
      return total;
    };

    const nodes = rows.map((r) => {
      const ancestorCount = computeAncestors(r.walletAddress);
      const descendantCount = computeDescendants(r.walletAddress);
      return {
        id: r.walletAddress,
        name: r.displayName,
        city: r.city,
        country: r.country,
        eraBadge: deriveEraBadge(r.miningStartDate),
        miningStartDate: r.miningStartDate,
        verified: Boolean(r.verifiedAt),
        disputed: r.inviteClaimDisputed,
        isSeededExample: r.isSeededExample,
        ancestorCount,
        descendantCount,
        generation: ancestorCount + 1,
      };
    });

    const edges = rows
      .filter(
        (r) =>
          r.invitedByWallet &&
          r.invitedByWallet !== r.walletAddress &&
          byWallet.has(r.invitedByWallet),
      )
      .map((r) => ({
        source: r.invitedByWallet!,
        target: r.walletAddress,
        disputed: r.inviteClaimDisputed,
      }));

    return {
      nodes,
      edges,
      summary: {
        totalNodes: nodes.length,
        totalLinks: edges.length,
        maxGeneration: nodes.reduce((m, n) => Math.max(m, n.generation), 1),
        disputedCount: edges.filter((e) => e.disputed).length,
      },
    };
  } catch (error) {
    throw dbErr('getGenealogyGraphData', error);
  }
}

export async function getWitnessLineageMetrics(walletAddress: string) {
  try {
    const graph = await getGenealogyGraphData();
    const match = graph.nodes.find((n) => n.id === walletAddress);
    if (!match) {
      return { ancestorCount: 0, descendantCount: 0, generation: 1 };
    }
    return {
      ancestorCount: match.ancestorCount,
      descendantCount: match.descendantCount,
      generation: match.generation,
    };
  } catch (error) {
    throw dbErr('getWitnessLineageMetrics', error);
  }
}

export async function seedGlobalMilestonesIfNeeded() {
  const existing = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(globalMilestones);
  if ((existing[0]?.count ?? 0) > 0) return;

  const defaults = [
    {
      year: 2019,
      date: '2019-03-14',
      eraTag: 'Founder Era 2019',
      titleEn: 'Pi Day Launch & First Mobile Mining',
      titleId: 'Peluncuran Hari Pi & Penambangan Seluler Pertama',
      descriptionEn:
        'Pi Network launched on March 14, 2019 with the whitepaper vision of accessible crypto mining on everyday phones.',
      descriptionId:
        'Pi Network diluncurkan pada 14 Maret 2019 dengan visi whitepaper untuk penambangan kripto yang mudah diakses lewat ponsel sehari-hari.',
      category: 'protocol',
    },
    {
      year: 2020,
      date: '2020-03-14',
      eraTag: 'Pioneer Era 2020-2021',
      titleEn: 'Phase 2 Testnet & Community Nodes',
      titleId: 'Testnet Fase 2 & Node Komunitas',
      descriptionEn:
        'Desktop Nodes and the Pi Testnet blockchain launched, allowing Pioneers worldwide to test decentralized consensus.',
      descriptionId:
        'Node desktop dan blockchain Pi Testnet mulai berjalan sehingga para Pioneer di seluruh dunia dapat menguji konsensus terdesentralisasi.',
      category: 'protocol',
    },
    {
      year: 2021,
      date: '2021-12-28',
      eraTag: 'Pioneer Era 2020-2021',
      titleEn: 'Enclosed Mainnet Period Begins',
      titleId: 'Dimulainya Periode Enclosed Mainnet',
      descriptionEn:
        'The Mainnet blockchain launched behind a firewall so millions of Pioneers could verify identity and build local utility first.',
      descriptionId:
        'Blockchain Mainnet meluncur di balik firewall agar jutaan Pioneer dapat menyelesaikan verifikasi identitas dan membangun utilitas lokal terlebih dahulu.',
      category: 'protocol',
    },
    {
      year: 2022,
      date: '2022-06-28',
      eraTag: 'Expansion Era 2022-2023',
      titleEn: 'Mass KYC & Early Peer-to-Peer Warung Trades',
      titleId: 'KYC Massal & Transaksi Warung Peer-to-Peer Awal',
      descriptionEn:
        'First real migrations unlocked grassroots peer-to-peer commerce across Indonesia, the Philippines, Nigeria, and Vietnam.',
      descriptionId:
        'Migrasi nyata pertama membuka perdagangan peer-to-peer akar rumput di Indonesia, Filipina, Nigeria, dan Vietnam.',
      category: 'community',
    },
    {
      year: 2024,
      date: '2024-07-01',
      eraTag: 'Migration Era 2024-2025',
      titleEn: 'Grace Period & Global Migration Wave',
      titleId: 'Masa Tenggang & Gelombang Migrasi Global',
      descriptionEn:
        'Millions of patient Pioneers completed their KYC queues and migrated balances onto Mainnet wallets.',
      descriptionId:
        'Jutaan Pioneer yang sabar menyelesaikan antrean KYC dan memigrasikan saldo mereka ke dompet Mainnet.',
      category: 'migration',
    },
    {
      year: 2025,
      date: '2025-02-20',
      eraTag: 'Migration Era 2024-2025',
      titleEn: 'Open Network Era Transition',
      titleId: 'Transisi ke Era Jaringan Terbuka (Open Network)',
      descriptionEn:
        'External connectivity opened for the Pi Mainnet ledger, connecting Pioneer communities to the wider global web.',
      descriptionId:
        'Konektivitas eksternal dibuka untuk buku besar Mainnet Pi, menghubungkan komunitas Pioneer dengan jaringan global yang lebih luas.',
      category: 'protocol',
    },
    {
      year: 2026,
      date: '2026-03-14',
      eraTag: 'Open Network Era 2026+',
      titleEn: 'SAKSI·19 Eternal Pioneer Archive',
      titleId: 'Arsip Abadi Pioneer SAKSI·19',
      descriptionEn:
        'Independent archival preservation launches so Pioneer memories remain cryptographically verifiable for generations.',
      descriptionId:
        'Pelestarian arsip independen diluncurkan agar ingatan para Pioneer tetap dapat diverifikasi secara kriptografis lintas generasi.',
      category: 'community',
    },
  ];

  for (const m of defaults) {
    await db.insert(globalMilestones).values({
      id: generateId('gbl'),
      ...m,
    });
  }
}

export async function listGlobalMilestones() {
  try {
    await seedGlobalMilestonesIfNeeded();
    return await db
      .select()
      .from(globalMilestones)
      .orderBy(asc(globalMilestones.date), asc(globalMilestones.year));
  } catch (error) {
    throw dbErr('listGlobalMilestones', error);
  }
}

export async function getLivingMapData(maxYear?: number) {
  try {
    const [witnessRows, markerRows] = await Promise.all([
      db
        .select({
          walletAddress: witnesses.walletAddress,
          city: witnesses.city,
          country: witnesses.country,
          miningStartDate: witnesses.miningStartDate,
          eraBadge: witnesses.eraBadge,
          verifiedAt: witnesses.verifiedAt,
        })
        .from(witnesses),
      db
        .select()
        .from(merchantMarkers)
        .where(eq(merchantMarkers.status, 'approved'))
        .orderBy(asc(merchantMarkers.yearAccepted)),
    ]);

    const filteredWitnesses = witnessRows.filter((w) => {
      const y = Number(w.miningStartDate.slice(0, 4)) || 2019;
      return maxYear ? y <= maxYear : true;
    });

    const filteredMarkers = markerRows.filter((m) =>
      maxYear ? m.yearAccepted <= maxYear : true,
    );

    const cityBuckets = new Map<
      string,
      {
        city: string;
        country: string;
        coordinates: [number, number] | null;
        count: number;
        years: number[];
      }
    >();

    for (const w of filteredWitnesses) {
      const key = `${w.city.trim().toLowerCase()}|${w.country.trim().toLowerCase()}`;
      const existing = cityBuckets.get(key);
      const yr = Number(w.miningStartDate.slice(0, 4)) || 2019;
      if (existing) {
        existing.count += 1;
        existing.years.push(yr);
      } else {
        cityBuckets.set(key, {
          city: w.city,
          country: w.country,
          coordinates: resolveCityCentroid(w.city, w.country),
          count: 1,
          years: [yr],
        });
      }
    }

    const countryCounts = new Map<string, number>();
    for (const w of filteredWitnesses) {
      countryCounts.set(w.country, (countryCounts.get(w.country) ?? 0) + 1);
    }

    // Build precomputed yearly growth index so time slider animates with zero latency
    const years: Record<number, { witnesses: number; countries: number }> = {};
    const currentYear = Math.max(2026, new Date().getFullYear());
    for (let y = 2019; y <= currentYear; y++) {
      const subset = witnessRows.filter(
        (w) => (Number(w.miningStartDate.slice(0, 4)) || 2019) <= y,
      );
      const countriesSet = new Set(subset.map((s) => s.country));
      years[y] = { witnesses: subset.length, countries: countriesSet.size };
    }

    return {
      clusters: Array.from(cityBuckets.values()).map((c) => ({
        city: c.city,
        country: c.country,
        coordinates: c.coordinates,
        witnessCount: c.count,
        earliestYear: Math.min(...c.years),
      })),
      merchants: filteredMarkers.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        city: m.city,
        country: m.country,
        yearAccepted: m.yearAccepted,
        description: m.description,
        coordinates: resolveCityCentroid(m.city, m.country),
      })),
      countries: Array.from(countryCounts.entries())
        .map(([country, count]) => ({ country, count }))
        .sort((a, b) => b.count - a.count),
      yearlySeries: years,
      totals: {
        witnesses: filteredWitnesses.length,
        countries: countryCounts.size,
        merchants: filteredMarkers.length,
      },
    };
  } catch (error) {
    throw dbErr('getLivingMapData', error);
  }
}

export async function getAdminDashboardData() {
  try {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [
      wCount,
      sCount,
      countryRows,
      verToday,
      openReports,
      pendingMarkers,
      recentAudit,
      recentStories,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(witnesses),
      db.select({ count: sql<number>`count(*)::int` }).from(stories),
      db
        .select({ country: witnesses.country })
        .from(witnesses)
        .groupBy(witnesses.country),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(witnesses)
        .where(and(isNotNull(witnesses.verifiedAt), gte(witnesses.verifiedAt, startOfDay))),
      db
        .select()
        .from(reports)
        .where(eq(reports.status, 'open'))
        .orderBy(desc(reports.createdAt)),
      db
        .select()
        .from(merchantMarkers)
        .where(eq(merchantMarkers.status, 'pending'))
        .orderBy(desc(merchantMarkers.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(30),
      db
        .select({
          id: stories.id,
          title: stories.title,
          status: stories.status,
          eraTag: stories.eraTag,
          walletAddress: stories.walletAddress,
          createdAt: stories.createdAt,
        })
        .from(stories)
        .orderBy(desc(stories.createdAt))
        .limit(25),
    ]);

    return {
      stats: {
        totalWitnesses: wCount[0]?.count ?? 0,
        totalStories: sCount[0]?.count ?? 0,
        totalCountries: countryRows.length,
        verificationsToday: verToday[0]?.count ?? 0,
        pendingReports: openReports.length,
        pendingMarkers: pendingMarkers.length,
      },
      reports: openReports,
      pendingMarkers,
      recentStories,
      recentAudit,
    };
  } catch (error) {
    throw dbErr('getAdminDashboardData', error);
  }
}

export async function moderateReport(params: {
  reportId: string;
  action: 'dismiss' | 'soft_delete';
  actor: string;
  note?: string;
}) {
  try {
    const found = await db
      .select()
      .from(reports)
      .where(eq(reports.id, params.reportId))
      .limit(1);
    if (!found[0]) return null;
    const report = found[0];

    const nextStatus = params.action === 'soft_delete' ? 'removed' : 'dismissed';
    await db
      .update(reports)
      .set({ status: nextStatus })
      .where(eq(reports.id, report.id));

    if (params.action === 'soft_delete' && report.targetType === 'story') {
      await db
        .update(stories)
        .set({ status: 'removed', updatedAt: new Date() })
        .where(eq(stories.id, report.targetId));
    }

    await recordAuditLog({
      actor: params.actor,
      action:
        params.action === 'soft_delete'
          ? 'MODERATION_SOFT_DELETE'
          : 'MODERATION_DISMISSED',
      target: `${report.targetType}:${report.targetId}`,
      details: params.note || `Report ${report.id} marked ${nextStatus}.`,
    });

    return { id: report.id, status: nextStatus };
  } catch (error) {
    throw dbErr('moderateReport', error);
  }
}
