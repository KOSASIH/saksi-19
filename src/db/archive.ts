import { and, asc, desc, eq, ilike, isNotNull, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  merkleRoots,
  milestones,
  photos,
  reports,
  stories,
  storyVersions,
  users,
  verificationChallenges,
  witnesses,
} from './schema.ts';
import {
  buildMerkleProof,
  computeDuplicateFingerprint,
  computeMerkleRoot,
  computeStoryVersionHash,
  deriveEraBadge,
  generateId,
  sha256Hex,
  signMerkleRoot,
  verifyMerkleProof,
  verifyMerkleSignature,
} from '../lib/crypto.ts';

function dbError(label: string, error: unknown): Error {
  console.error(`Database error (${label}):`, error);
  return new Error('Archive database request failed. Please try again shortly.', {
    cause: error,
  });
}

function isAdminEmail(email: string): boolean {
  const configured = (process.env['ADMIN_EMAILS'] ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return configured.includes(email.toLowerCase());
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const role = isAdminEmail(email) ? 'moderator' : 'pioneer';
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing[0]) {
      const nextRole = role === 'moderator' ? 'moderator' : existing[0].role;
      const updated = await db
        .update(users)
        .set({
          email,
          displayName: displayName ?? existing[0].displayName,
          role: nextRole,
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(users)
      .values({ uid, email, displayName: displayName ?? null, role })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return inserted[0];
  } catch (error) {
    throw dbError('getOrCreateUser', error);
  }
}

export async function recordAuditLog(params: {
  actor: string;
  action: string;
  target: string;
  details?: string;
}) {
  try {
    await db.insert(auditLogs).values({
      id: generateId('aud'),
      actor: params.actor,
      action: params.action,
      target: params.target,
      details: params.details ?? null,
    });
  } catch (error) {
    console.error('Failed to record audit log:', error);
  }
}

export async function recomputeMerkleRootForDate(dateStr: string) {
  try {
    const rows = await db
      .select({
        latestHash: stories.latestHash,
        createdAt: stories.createdAt,
      })
      .from(stories)
      .where(eq(stories.status, 'published'))
      .orderBy(asc(stories.createdAt));

    const matchingLeaves = rows
      .filter((r) => r.createdAt.toISOString().slice(0, 10) <= dateStr)
      .map((r) => r.latestHash);

    const rootHash = computeMerkleRoot(matchingLeaves);
    const { signature, publicKeyPem } = signMerkleRoot(
      dateStr,
      rootHash,
      matchingLeaves.length,
    );

    const saved = await db
      .insert(merkleRoots)
      .values({
        date: dateStr,
        rootHash,
        storyCount: matchingLeaves.length,
        leafHashesJson: JSON.stringify(matchingLeaves.sort()),
        signature,
        publicKeyPem,
        computedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: merkleRoots.date,
        set: {
          rootHash,
          storyCount: matchingLeaves.length,
          leafHashesJson: JSON.stringify(matchingLeaves.sort()),
          signature,
          publicKeyPem,
          computedAt: new Date(),
        },
      })
      .returning();

    return saved[0];
  } catch (error) {
    throw dbError('recomputeMerkleRootForDate', error);
  }
}

export async function getArchiveOverview() {
  try {
    const [witnessCountRes, storyCountRes, countryRows, eraRows, latestRootRows] =
      await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(witnesses),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(stories)
          .where(eq(stories.status, 'published')),
        db
          .select({
            country: witnesses.country,
            count: sql<number>`count(*)::int`,
          })
          .from(witnesses)
          .groupBy(witnesses.country)
          .orderBy(desc(sql`count(*)`)),
        db
          .select({
            era: witnesses.eraBadge,
            count: sql<number>`count(*)::int`,
          })
          .from(witnesses)
          .groupBy(witnesses.eraBadge)
          .orderBy(asc(witnesses.eraBadge)),
        db.select().from(merkleRoots).orderBy(desc(merkleRoots.date)).limit(1),
      ]);

    const featuredStories = await db
      .select({
        id: stories.id,
        title: stories.title,
        body: stories.body,
        language: stories.language,
        eraTag: stories.eraTag,
        locationLabel: stories.locationLabel,
        coverImage: stories.coverImage,
        currentVersion: stories.currentVersion,
        latestHash: stories.latestHash,
        createdAt: stories.createdAt,
        walletAddress: stories.walletAddress,
        witnessName: witnesses.displayName,
        witnessCity: witnesses.city,
        witnessCountry: witnesses.country,
        witnessEra: witnesses.eraBadge,
        verifiedAt: witnesses.verifiedAt,
        isSeededExample: witnesses.isSeededExample,
      })
      .from(stories)
      .innerJoin(witnesses, eq(stories.walletAddress, witnesses.walletAddress))
      .where(eq(stories.status, 'published'))
      .orderBy(desc(stories.createdAt))
      .limit(6);

    const recentAudit = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(6);

    return {
      stats: {
        witnessCount: witnessCountRes[0]?.count ?? 0,
        storyCount: storyCountRes[0]?.count ?? 0,
        countryCount: countryRows.length,
        eraCount: eraRows.length,
      },
      countries: countryRows,
      eras: eraRows,
      latestMerkleRoot: latestRootRows[0] ?? null,
      featuredStories,
      recentAudit,
    };
  } catch (error) {
    throw dbError('getArchiveOverview', error);
  }
}

export async function listWitnesses(filters: {
  q?: string;
  era?: string;
  country?: string;
  verifiedOnly?: boolean;
}) {
  try {
    const conditions = [];
    if (filters.era && filters.era !== 'all') {
      conditions.push(eq(witnesses.eraBadge, filters.era));
    }
    if (filters.country && filters.country !== 'all') {
      conditions.push(eq(witnesses.country, filters.country));
    }
    if (filters.verifiedOnly) {
      conditions.push(isNotNull(witnesses.verifiedAt));
    }
    if (filters.q && filters.q.trim()) {
      const pattern = `%${filters.q.trim()}%`;
      conditions.push(
        or(
          ilike(witnesses.displayName, pattern),
          ilike(witnesses.city, pattern),
          ilike(witnesses.country, pattern),
          ilike(witnesses.walletAddress, pattern),
          ilike(witnesses.eraBadge, pattern),
        ),
      );
    }

    const rows = await db
      .select()
      .from(witnesses)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(witnesses.miningStartDate), desc(witnesses.createdAt))
      .limit(100);

    const storyCounts = await db
      .select({
        walletAddress: stories.walletAddress,
        count: sql<number>`count(*)::int`,
      })
      .from(stories)
      .where(eq(stories.status, 'published'))
      .groupBy(stories.walletAddress);

    const countMap = new Map(storyCounts.map((s) => [s.walletAddress, s.count]));

    const inviteCounts = await db
      .select({
        inviter: witnesses.invitedByWallet,
        count: sql<number>`count(*)::int`,
      })
      .from(witnesses)
      .where(isNotNull(witnesses.invitedByWallet))
      .groupBy(witnesses.invitedByWallet);

    const inviteMap = new Map(
      inviteCounts.map((i) => [i.inviter ?? '', i.count]),
    );

    return rows.map((w) => ({
      ...w,
      ownerUid: undefined,
      storyCount: countMap.get(w.walletAddress) ?? 0,
      inviteeCount: inviteMap.get(w.walletAddress) ?? 0,
    }));
  } catch (error) {
    throw dbError('listWitnesses', error);
  }
}

export async function getWitnessDetail(walletAddress: string) {
  try {
    const found = await db
      .select()
      .from(witnesses)
      .where(eq(witnesses.walletAddress, walletAddress))
      .limit(1);

    if (!found[0]) return null;
    const witness = found[0];

    const [witnessStories, witnessMilestones, inviterRow, inviteeRows] =
      await Promise.all([
        db
          .select()
          .from(stories)
          .where(
            and(
              eq(stories.walletAddress, walletAddress),
              eq(stories.status, 'published'),
            ),
          )
          .orderBy(desc(stories.createdAt)),
        db
          .select()
          .from(milestones)
          .where(eq(milestones.walletAddress, walletAddress))
          .orderBy(asc(milestones.date)),
        witness.invitedByWallet
          ? db
              .select({
                walletAddress: witnesses.walletAddress,
                displayName: witnesses.displayName,
                eraBadge: witnesses.eraBadge,
                city: witnesses.city,
                country: witnesses.country,
                verifiedAt: witnesses.verifiedAt,
              })
              .from(witnesses)
              .where(eq(witnesses.walletAddress, witness.invitedByWallet))
              .limit(1)
          : Promise.resolve([]),
        db
          .select({
            walletAddress: witnesses.walletAddress,
            displayName: witnesses.displayName,
            eraBadge: witnesses.eraBadge,
            city: witnesses.city,
            country: witnesses.country,
            miningStartDate: witnesses.miningStartDate,
            verifiedAt: witnesses.verifiedAt,
            inviteClaimDisputed: witnesses.inviteClaimDisputed,
            inviteClaimDisputedReason: witnesses.inviteClaimDisputedReason,
          })
          .from(witnesses)
          .where(eq(witnesses.invitedByWallet, walletAddress))
          .orderBy(asc(witnesses.miningStartDate)),
      ]);

    return {
      witness: {
        ...witness,
        fingerprint: sha256Hex(
          `${witness.walletAddress}|${witness.displayName}|${witness.miningStartDate}|${witness.eraBadge}`,
        ),
      },
      stories: witnessStories,
      milestones: witnessMilestones,
      inviter: inviterRow[0] ?? null,
      invitees: inviteeRows,
    };
  } catch (error) {
    throw dbError('getWitnessDetail', error);
  }
}

export async function detectInvitationCycle(
  walletAddress: string,
  candidateInviter: string | null,
): Promise<boolean> {
  if (!candidateInviter) return false;
  if (candidateInviter === walletAddress) return true;

  const visited = new Set<string>([walletAddress]);
  let current: string | null = candidateInviter;
  let depth = 0;

  while (current && depth < 64) {
    if (visited.has(current)) return true;
    visited.add(current);
    const nextRow = await db
      .select({ invitedByWallet: witnesses.invitedByWallet })
      .from(witnesses)
      .where(eq(witnesses.walletAddress, current))
      .limit(1);
    current = nextRow[0]?.invitedByWallet ?? null;
    depth += 1;
  }

  return false;
}

export async function listStories(filters: {
  q?: string;
  era?: string;
  country?: string;
  verifiedOnly?: boolean;
  limit?: number;
}) {
  try {
    const conditions = [eq(stories.status, 'published')];
    if (filters.era && filters.era !== 'all') {
      conditions.push(eq(stories.eraTag, filters.era));
    }
    if (filters.country && filters.country !== 'all') {
      conditions.push(eq(witnesses.country, filters.country));
    }
    if (filters.verifiedOnly) {
      conditions.push(isNotNull(witnesses.verifiedAt));
    }
    if (filters.q && filters.q.trim()) {
      const pattern = `%${filters.q.trim()}%`;
      const searchCond = or(
        ilike(stories.title, pattern),
        ilike(stories.body, pattern),
        ilike(stories.locationLabel, pattern),
        ilike(stories.eraTag, pattern),
        ilike(witnesses.displayName, pattern),
        ilike(witnesses.city, pattern),
        ilike(witnesses.country, pattern),
      );
      if (searchCond) conditions.push(searchCond);
    }

    const rows = await db
      .select({
        id: stories.id,
        title: stories.title,
        body: stories.body,
        language: stories.language,
        eraTag: stories.eraTag,
        locationLabel: stories.locationLabel,
        coverImage: stories.coverImage,
        status: stories.status,
        currentVersion: stories.currentVersion,
        latestHash: stories.latestHash,
        createdAt: stories.createdAt,
        updatedAt: stories.updatedAt,
        walletAddress: stories.walletAddress,
        witnessName: witnesses.displayName,
        witnessCity: witnesses.city,
        witnessCountry: witnesses.country,
        witnessEra: witnesses.eraBadge,
        verifiedAt: witnesses.verifiedAt,
        isSeededExample: witnesses.isSeededExample,
      })
      .from(stories)
      .innerJoin(witnesses, eq(stories.walletAddress, witnesses.walletAddress))
      .where(and(...conditions))
      .orderBy(desc(stories.createdAt))
      .limit(Math.min(filters.limit ?? 50, 100));

    return rows;
  } catch (error) {
    throw dbError('listStories', error);
  }
}

export async function getStoryDetail(storyId: string) {
  try {
    const found = await db
      .select({
        id: stories.id,
        title: stories.title,
        body: stories.body,
        language: stories.language,
        eraTag: stories.eraTag,
        locationLabel: stories.locationLabel,
        coverImage: stories.coverImage,
        status: stories.status,
        currentVersion: stories.currentVersion,
        latestHash: stories.latestHash,
        createdAt: stories.createdAt,
        updatedAt: stories.updatedAt,
        walletAddress: stories.walletAddress,
        witnessName: witnesses.displayName,
        witnessCity: witnesses.city,
        witnessCountry: witnesses.country,
        witnessEra: witnesses.eraBadge,
        miningStartDate: witnesses.miningStartDate,
        verifiedAt: witnesses.verifiedAt,
        isSeededExample: witnesses.isSeededExample,
      })
      .from(stories)
      .innerJoin(witnesses, eq(stories.walletAddress, witnesses.walletAddress))
      .where(eq(stories.id, storyId))
      .limit(1);

    if (!found[0]) return null;
    const story = found[0];

    const [versions, storyPhotos, roots] = await Promise.all([
      db
        .select()
        .from(storyVersions)
        .where(eq(storyVersions.storyId, storyId))
        .orderBy(asc(storyVersions.version)),
      db.select().from(photos).where(eq(photos.storyId, storyId)),
      db.select().from(merkleRoots).orderBy(desc(merkleRoots.date)).limit(10),
    ]);

    let hashChainValid = true;
    for (let i = 0; i < versions.length; i++) {
      const v = versions[i];
      const expectedPrev = i === 0 ? null : versions[i - 1].bodyHash;
      const recomputed = computeStoryVersionHash({
        storyId,
        version: v.version,
        title: v.title,
        body: v.body,
        prevVersionHash: expectedPrev,
      });
      if (v.prevVersionHash !== expectedPrev || v.bodyHash !== recomputed) {
        hashChainValid = false;
        break;
      }
    }

    let merkleInclusion: {
      date: string;
      rootHash: string;
      proof: { sibling: string; position: 'left' | 'right' }[];
      verified: boolean;
      signatureValid: boolean;
    } | null = null;

    for (const root of roots) {
      const leaves = JSON.parse(root.leafHashesJson) as string[];
      if (leaves.includes(story.latestHash)) {
        const proof = buildMerkleProof(leaves, story.latestHash);
        if (proof) {
          merkleInclusion = {
            date: root.date,
            rootHash: root.rootHash,
            proof,
            verified: verifyMerkleProof(story.latestHash, proof, root.rootHash),
            signatureValid: verifyMerkleSignature(
              root.date,
              root.rootHash,
              root.storyCount,
              root.signature,
              root.publicKeyPem,
            ),
          };
          break;
        }
      }
    }

    return {
      story,
      versions,
      photos: storyPhotos,
      hashChainValid,
      merkleInclusion,
    };
  } catch (error) {
    throw dbError('getStoryDetail', error);
  }
}

export async function createStoryWithVersion(params: {
  walletAddress: string;
  title: string;
  body: string;
  language?: string;
  eraTag: string;
  locationLabel: string;
  photo?: {
    dataUrl: string;
    width: number;
    height: number;
    caption?: string | null;
  } | null;
  actor: string;
}) {
  try {
    const duplicateFingerprint = computeDuplicateFingerprint(params.title, params.body);
    const dup = await db
      .select({ id: stories.id, title: stories.title })
      .from(stories)
      .where(
        and(
          eq(stories.duplicateFingerprint, duplicateFingerprint),
          eq(stories.status, 'published'),
        ),
      )
      .limit(1);

    if (dup[0]) {
      return {
        conflict: true as const,
        existingId: dup[0].id,
        error: `A story with identical content already exists in the archive ("${dup[0].title}").`,
      };
    }

    const storyId = generateId('sty');
    const bodyHash = computeStoryVersionHash({
      storyId,
      version: 1,
      title: params.title,
      body: params.body,
      prevVersionHash: null,
    });

    const coverImage = params.photo?.dataUrl ?? null;

    const [createdStory] = await db
      .insert(stories)
      .values({
        id: storyId,
        walletAddress: params.walletAddress,
        title: params.title,
        body: params.body,
        language: params.language ?? 'en',
        eraTag: params.eraTag,
        locationLabel: params.locationLabel,
        coverImage,
        status: 'published',
        currentVersion: 1,
        latestHash: bodyHash,
        duplicateFingerprint,
      })
      .returning();

    await db.insert(storyVersions).values({
      id: generateId('stv'),
      storyId,
      version: 1,
      title: params.title,
      body: params.body,
      bodyHash,
      prevVersionHash: null,
    });

    if (params.photo) {
      const mimeMatch = params.photo.dataUrl.match(/^data:(image\/[a-z]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      await db.insert(photos).values({
        id: generateId('pho'),
        storyId,
        storageKey: `local-archive/${storyId}/${Date.now()}`,
        mimeType,
        width: params.photo.width,
        height: params.photo.height,
        caption: params.photo.caption ?? null,
        sha256: sha256Hex(params.photo.dataUrl),
        dataUrl: params.photo.dataUrl,
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    await recomputeMerkleRootForDate(today);
    await recordAuditLog({
      actor: params.actor,
      action: 'STORY_PUBLISHED',
      target: storyId,
      details: `v1 hash ${bodyHash.slice(0, 16)}… bound to ${params.walletAddress.slice(0, 8)}…`,
    });

    return { conflict: false as const, story: createdStory };
  } catch (error) {
    throw dbError('createStoryWithVersion', error);
  }
}

export async function appendStoryVersion(params: {
  storyId: string;
  title: string;
  body: string;
  language?: string;
  locationLabel?: string;
  eraTag?: string;
  actor: string;
}) {
  try {
    const existing = await db
      .select()
      .from(stories)
      .where(eq(stories.id, params.storyId))
      .limit(1);
    if (!existing[0]) return null;

    const current = existing[0];
    const nextVersion = current.currentVersion + 1;
    const bodyHash = computeStoryVersionHash({
      storyId: current.id,
      version: nextVersion,
      title: params.title,
      body: params.body,
      prevVersionHash: current.latestHash,
    });

    await db.insert(storyVersions).values({
      id: generateId('stv'),
      storyId: current.id,
      version: nextVersion,
      title: params.title,
      body: params.body,
      bodyHash,
      prevVersionHash: current.latestHash,
    });

    const [updated] = await db
      .update(stories)
      .set({
        title: params.title,
        body: params.body,
        language: params.language ?? current.language,
        locationLabel: params.locationLabel ?? current.locationLabel,
        eraTag: params.eraTag ?? current.eraTag,
        currentVersion: nextVersion,
        latestHash: bodyHash,
        duplicateFingerprint: computeDuplicateFingerprint(params.title, params.body),
        updatedAt: new Date(),
      })
      .where(eq(stories.id, current.id))
      .returning();

    const today = new Date().toISOString().slice(0, 10);
    await recomputeMerkleRootForDate(today);
    await recordAuditLog({
      actor: params.actor,
      action: 'STORY_VERSION_APPENDED',
      target: current.id,
      details: `v${nextVersion} hash ${bodyHash.slice(0, 16)}… (chained from ${current.latestHash.slice(0, 12)}…)`,
    });

    return updated;
  } catch (error) {
    throw dbError('appendStoryVersion', error);
  }
}

export async function getTransparencyData() {
  try {
    const [roots, logs, openReports] = await Promise.all([
      db.select().from(merkleRoots).orderBy(desc(merkleRoots.date)).limit(30),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(40),
      db
        .select()
        .from(reports)
        .orderBy(desc(reports.createdAt))
        .limit(25),
    ]);

    return {
      merkleRoots: roots.map((r) => ({
        date: r.date,
        rootHash: r.rootHash,
        storyCount: r.storyCount,
        signature: r.signature,
        publicKeyPem: r.publicKeyPem,
        computedAt: r.computedAt,
        signatureValid: verifyMerkleSignature(
          r.date,
          r.rootHash,
          r.storyCount,
          r.signature,
          r.publicKeyPem,
        ),
        leaves: JSON.parse(r.leafHashesJson) as string[],
      })),
      auditLogs: logs,
      reportsSummary: openReports.map((rep) => ({
        id: rep.id,
        targetType: rep.targetType,
        targetId: rep.targetId,
        reason: rep.reason,
        status: rep.status,
        createdAt: rep.createdAt,
      })),
    };
  } catch (error) {
    throw dbError('getTransparencyData', error);
  }
}

export async function exportVerifiableSnapshot() {
  try {
    const [allWitnesses, allStories, allVersions, allRoots, allMilestones, allAudit] =
      await Promise.all([
        db.select().from(witnesses).orderBy(asc(witnesses.miningStartDate)),
        db
          .select()
          .from(stories)
          .where(eq(stories.status, 'published'))
          .orderBy(asc(stories.createdAt)),
        db.select().from(storyVersions).orderBy(asc(storyVersions.storyId), asc(storyVersions.version)),
        db.select().from(merkleRoots).orderBy(desc(merkleRoots.date)),
        db.select().from(milestones).orderBy(asc(milestones.date)),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(200),
      ]);

    const snapshotCore = {
      archive: 'SAKSI-19 (Witness-19)',
      schemaVersion: '1.0',
      exportedAt: new Date().toISOString(),
      integrityAlgorithm: 'SHA-256 + Ed25519',
      witnesses: allWitnesses.map(({ ownerUid: _u, ...pub }) => pub),
      stories: allStories,
      storyVersions: allVersions,
      merkleRoots: allRoots,
      milestones: allMilestones,
      auditLogs: allAudit,
    };

    const snapshotSha256 = sha256Hex(JSON.stringify(snapshotCore));
    return {
      ...snapshotCore,
      snapshotSha256,
    };
  } catch (error) {
    throw dbError('exportVerifiableSnapshot', error);
  }
}

export async function getUserOwnedWitnesses(ownerUid: string) {
  try {
    return await db
      .select()
      .from(witnesses)
      .where(eq(witnesses.ownerUid, ownerUid))
      .orderBy(desc(witnesses.createdAt));
  } catch (error) {
    throw dbError('getUserOwnedWitnesses', error);
  }
}

export async function getChallengeByCode(code: string) {
  try {
    const rows = await db
      .select()
      .from(verificationChallenges)
      .where(eq(verificationChallenges.code, code.toUpperCase()))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    throw dbError('getChallengeByCode', error);
  }
}

export async function seedInitialArchiveIfNeeded() {
  const existing = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(witnesses);
  if ((existing[0]?.count ?? 0) > 0) {
    return { seeded: false, count: existing[0]?.count ?? 0 };
  }

  const starterWitnesses = [
    {
      walletAddress: 'GAAK2X7R4M5P2Q5W7E3T6Y2U4I7O2A2S5D7F2G4H7J2K3L6Z7X2C5V2B',
      displayName: 'Bapak Hendra Wijaya',
      country: 'Indonesia',
      city: 'Bandung',
      miningStartDate: '2019-04-12',
      invitedByWallet: null,
      kycYear: 2022,
      migrationDate: '2022-07-19',
      firstPhone: 'Xiaomi Redmi Note 5',
      firstTransactionStory: 'Traded 2 kg of Priangan coffee beans with a fellow teacher in Dago using our very first Mainnet transfer.',
      bio: 'Retired vocational school teacher documenting the earliest Pioneer study circles in West Java.',
      legacyContact: 'Raka Wijaya (Son)',
      verifiedAt: new Date('2024-02-11T08:15:00Z'),
      verificationTxHash: '4d28b79f6a1e3c5b8e0d2f4a6c8e1b3d5f7a9c2e4b6d8f0a2c4e6b8d0f2a4c6e',
    },
  ];

  for (const w of starterWitnesses) {
    await db
      .insert(witnesses)
      .values({
        walletAddress: w.walletAddress,
        displayName: w.displayName,
        country: w.country,
        city: w.city,
        miningStartDate: w.miningStartDate,
        invitedByWallet: w.invitedByWallet,
        eraBadge: deriveEraBadge(w.miningStartDate),
        kycYear: w.kycYear,
        migrationDate: w.migrationDate,
        firstPhone: w.firstPhone,
        firstTransactionStory: w.firstTransactionStory,
        bio: w.bio,
        legacyContact: w.legacyContact,
        network: 'testnet',
        verifiedAt: w.verifiedAt,
        verificationTxHash: w.verificationTxHash,
        isSeededExample: true,
      })
      .onConflictDoNothing();

    await db.insert(milestones).values([
      {
        id: generateId('mls'),
        walletAddress: w.walletAddress,
        type: 'mining_start',
        date: w.miningStartDate,
        note: `Began daily mining on ${w.firstPhone}.`,
      },
      {
        id: generateId('mls'),
        walletAddress: w.walletAddress,
        type: 'migration',
        date: w.migrationDate,
        note: `Completed Mainnet migration checklist (${w.country}).`,
      },
    ]);
  }

  const starterStories = [
    {
      walletAddress: starterWitnesses[0].walletAddress,
      title: 'The Morning We Downloaded Pi on a Cracked Redmi Note 5',
      body: `In April 2019, our school break room in Bandung smelled of wet rain and black robusta coffee. A former student stopped by my desk and showed me a small purple circle on a screen that did not drain the battery or ask for bank details.\n\nMost of us did not imagine how many years would pass between that quiet tap and a real ledger. I kept a pencil line on the corner of my attendance notebook every evening so I would not forget the hour. When the first phone finally died in 2021, I realized the memory of those mornings—and the friends who believed in patience before hype—deserved a permanent book.`,
      eraTag: '2019 Founder Era',
      locationLabel: 'Bandung, Indonesia',
      coverImage: '/src/assets/images/story_first_phone_1798632156085.jpg',
      createdAt: new Date('2025-11-12T07:00:00Z'),
    },
  ];

  for (const s of starterStories) {
    const storyId = generateId('sty');
    const bodyHash = computeStoryVersionHash({
      storyId,
      version: 1,
      title: s.title,
      body: s.body,
      prevVersionHash: null,
    });

    await db.insert(stories).values({
      id: storyId,
      walletAddress: s.walletAddress,
      title: s.title,
      body: s.body,
      eraTag: s.eraTag,
      locationLabel: s.locationLabel,
      coverImage: s.coverImage,
      status: 'published',
      currentVersion: 1,
      latestHash: bodyHash,
      duplicateFingerprint: computeDuplicateFingerprint(s.title, s.body),
      createdAt: s.createdAt,
      updatedAt: s.createdAt,
    });

    await db.insert(storyVersions).values({
      id: generateId('stv'),
      storyId,
      version: 1,
      title: s.title,
      body: s.body,
      bodyHash,
      prevVersionHash: null,
      createdAt: s.createdAt,
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  await recomputeMerkleRootForDate(today);
  await recordAuditLog({
    actor: 'archive-initializer',
    action: 'ARCHIVE_INITIALIZED',
    target: 'SAKSI·19',
    details: 'Initialized 1 example Witness profile and 1 example story with SHA-256 hash chain.',
  });

  return { seeded: true, count: starterWitnesses.length };
}
