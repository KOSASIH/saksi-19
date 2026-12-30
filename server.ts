import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { eq, desc, and } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  milestones,
  reports,
  stories,
  verificationChallenges,
  witnesses,
} from './src/db/schema.ts';
import {
  appendStoryVersion,
  createStoryWithVersion,
  detectInvitationCycle,
  exportVerifiableSnapshot,
  getArchiveOverview,
  getChallengeByCode,
  getOrCreateUser,
  getStoryDetail,
  getTransparencyData,
  getUserOwnedWitnesses,
  getWitnessDetail,
  listStories,
  listWitnesses,
  recomputeMerkleRootForDate,
  recordAuditLog,
  seedInitialArchiveIfNeeded,
} from './src/db/archive.ts';
import {
  deriveEraBadge,
  generateChallengeCode,
  generateId,
  getArchivePublicKeyPem,
  isValidPiPublicAddress,
  looksLikeSecretOrPassphrase,
} from './src/lib/crypto.ts';
import {
  checkHorizonForChallenge,
  getArchiveConfig,
  lookupPublicAccountOnHorizon,
  type PiNetworkMode,
} from './src/lib/horizon.ts';
import { renderWitnessCertificateSvg } from './src/lib/certificate-svg.ts';
import {
  createChallengeSchema,
  milestoneCreateSchema,
  piAddressSchema,
  reportCreateSchema,
  storyCreateSchema,
  storyUpdateSchema,
  witnessProfileSchema,
} from './src/lib/validation.ts';
import {
  optionalAuth,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';

const PORT = Number(process.env['PORT'] ?? 3000);
const app = express();

app.set('trust proxy', 1);

// Baseline security headers (CSP tuned for React/Vite & Google Fonts/Firebase Auth)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '2.5mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please pause briefly and try again.' },
});

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Write rate limit reached. Please try again in a few minutes.' },
});

app.use('/api', apiLimiter);

// Health endpoint (no eager DB ping on startup)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'SAKSI·19',
    timestamp: new Date().toISOString(),
  });
});

// Archive config (non-secret public config)
app.get('/api/config', (_req, res) => {
  const testnet = getArchiveConfig('testnet');
  const mainnet = getArchiveConfig('mainnet');
  res.json({
    networks: { testnet, mainnet },
    defaultNetwork: 'testnet',
    archiveWalletEnvVar: 'ARCHIVE_WALLET_ADDRESS',
    ed25519PublicKeyPem: getArchivePublicKeyPem(),
    safetyNotice: 'SAKSI·19 will never ask for your passphrase, private key, or seed phrase.',
  });
});

// Overview endpoint (returns counts, featured stories, latest Merkle root)
app.get('/api/archive/overview', async (_req, res) => {
  try {
    let overview = await getArchiveOverview();
    if (overview.stats.witnessCount === 0) {
      await seedInitialArchiveIfNeeded();
      overview = await getArchiveOverview();
    } else if (overview.stats.storyCount > 0 && !overview.latestMerkleRoot) {
      await recomputeMerkleRootForDate(new Date().toISOString().slice(0, 10));
      overview = await getArchiveOverview();
    }
    res.json(overview);
  } catch (error) {
    console.error('Overview failed:', error);
    res.status(500).json({ error: 'Unable to load archive overview.' });
  }
});

// Authenticated user profile & owned verified wallets
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    const user = await getOrCreateUser(uid, email, name);
    const ownedWitnesses = await getUserOwnedWitnesses(uid);
    res.json({ user, ownedWitnesses });
  } catch (error) {
    console.error('/api/me error:', error);
    res.status(500).json({ error: 'Unable to load account profile.' });
  }
});

// List / search Witnesses
app.get('/api/witnesses', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const era = typeof req.query.era === 'string' ? req.query.era : undefined;
    const country = typeof req.query.country === 'string' ? req.query.country : undefined;
    const verifiedOnly = req.query.verifiedOnly === 'true';

    if (q && looksLikeSecretOrPassphrase(q)) {
      res.status(400).json({
        error:
          'Input blocked for your safety: never paste a passphrase or private key into search.',
      });
      return;
    }

    const items = await listWitnesses({ q, era, country, verifiedOnly });
    res.json({ witnesses: items });
  } catch (error) {
    console.error('GET /api/witnesses failed:', error);
    res.status(500).json({ error: 'Unable to load Witness directory.' });
  }
});

// Read-only public wallet lookup (also checks Horizon if address is valid & not yet in DB)
app.get('/api/witnesses/:address', async (req, res) => {
  try {
    const address = String(req.params.address ?? '').trim();
    const parsed = piAddressSchema.safeParse(address);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid Pi address.' });
      return;
    }

    const detail = await getWitnessDetail(parsed.data);
    if (!detail) {
      const network: PiNetworkMode = req.query.network === 'mainnet' ? 'mainnet' : 'testnet';
      const horizon = await lookupPublicAccountOnHorizon(network, parsed.data);
      res.status(404).json({
        error: 'No archival Witness record exists for this public Pi address yet.',
        walletAddress: parsed.data,
        horizon,
      });
      return;
    }

    res.json({
      witness: {
        ...detail.witness,
        ownerUid: undefined,
      },
      stories: detail.stories,
      milestones: detail.milestones,
      inviter: detail.inviter,
      invitees: detail.invitees,
    });
  } catch (error) {
    console.error('GET /api/witnesses/:address failed:', error);
    res.status(500).json({ error: 'Unable to load Witness profile.' });
  }
});

// Server-side rendered Akta Pioneer SVG certificate with real embedded scannable QR
app.get('/api/witnesses/:address/certificate.svg', async (req, res) => {
  try {
    const address = String(req.params.address ?? '').trim();
    const parsed = piAddressSchema.safeParse(address);
    if (!parsed.success) {
      res.status(400).send('Invalid Pi public address.');
      return;
    }

    const detail = await getWitnessDetail(parsed.data);
    if (!detail) {
      res.status(404).send('Witness record not found.');
      return;
    }

    const appUrl =
      process.env['APP_URL']?.trim() || `${req.protocol}://${req.get('host')}`;
    const profileUrl = `${appUrl.replace(/\/$/, '')}/?view=witness&wallet=${encodeURIComponent(detail.witness.walletAddress)}`;

    const svg = await renderWitnessCertificateSvg({
      walletAddress: detail.witness.walletAddress,
      displayName: detail.witness.displayName,
      country: detail.witness.country,
      city: detail.witness.city,
      miningStartDate: detail.witness.miningStartDate,
      eraBadge: detail.witness.eraBadge,
      kycYear: detail.witness.kycYear,
      migrationDate: detail.witness.migrationDate,
      verifiedAt: detail.witness.verifiedAt,
      network: detail.witness.network,
      isSeededExample: detail.witness.isSeededExample,
      storyCount: detail.stories.length,
      profileUrl,
    });

    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    if (req.query.download === '1') {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="saksi-19-akta-${detail.witness.walletAddress.slice(0, 8)}.svg"`,
      );
    }
    res.send(svg);
  } catch (error) {
    console.error('Certificate render error:', error);
    res.status(500).send('Unable to generate certificate.');
  }
});

// Update Witness profile (owner only)
app.put('/api/witnesses/:address', requireAuth, writeLimiter, async (req: AuthRequest, res) => {
  try {
    const address = String(req.params.address ?? '').trim();
    const parsedAddr = piAddressSchema.safeParse(address);
    if (!parsedAddr.success) {
      res.status(400).json({ error: parsedAddr.error.issues[0]?.message ?? 'Invalid Pi address.' });
      return;
    }

    const parsedBody = witnessProfileSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: parsedBody.error.issues[0]?.message ?? 'Invalid profile data.' });
      return;
    }

    const existing = await db
      .select()
      .from(witnesses)
      .where(eq(witnesses.walletAddress, parsedAddr.data))
      .limit(1);

    if (!existing[0]) {
      res.status(404).json({ error: 'Witness record not found. Verify wallet ownership first.' });
      return;
    }
    if (existing[0].ownerUid !== req.user!.uid) {
      res.status(403).json({ error: 'Only the verified owner of this wallet may update its profile.' });
      return;
    }

    const data = parsedBody.data;
    if (data.invitedByWallet) {
      const inviterExists = await db
        .select({ verifiedAt: witnesses.verifiedAt })
        .from(witnesses)
        .where(eq(witnesses.walletAddress, data.invitedByWallet))
        .limit(1);
      if (!inviterExists[0] || !inviterExists[0].verifiedAt) {
        res.status(400).json({
          error: 'Anti-fraud rule: inviter address must be an already verified Witness in the archive.',
        });
        return;
      }
      const hasCycle = await detectInvitationCycle(parsedAddr.data, data.invitedByWallet);
      if (hasCycle) {
        res.status(400).json({
          error: 'Anti-fraud rule: invitation cycles are forbidden.',
        });
        return;
      }
    }

    const eraBadge = deriveEraBadge(data.miningStartDate);
    const [updated] = await db
      .update(witnesses)
      .set({
        displayName: data.displayName,
        country: data.country,
        city: data.city,
        miningStartDate: data.miningStartDate,
        invitedByWallet: data.invitedByWallet,
        eraBadge,
        kycYear: data.kycYear ?? null,
        migrationDate: data.migrationDate ?? null,
        firstPhone: data.firstPhone ?? null,
        firstTransactionStory: data.firstTransactionStory ?? null,
        bio: data.bio ?? null,
        legacyContact: data.legacyContact ?? null,
        updatedAt: new Date(),
      })
      .where(eq(witnesses.walletAddress, parsedAddr.data))
      .returning();

    await recordAuditLog({
      actor: req.user!.email ?? req.user!.uid,
      action: 'WITNESS_UPDATED',
      target: parsedAddr.data,
      details: `Updated profile for ${data.displayName} (${eraBadge})`,
    });

    res.json({ witness: { ...updated, ownerUid: undefined } });
  } catch (error) {
    console.error('PUT /api/witnesses/:address failed:', error);
    res.status(500).json({ error: 'Unable to update Witness profile.' });
  }
});

// Add personal milestone to Witness timeline
app.post('/api/witnesses/:address/milestones', requireAuth, writeLimiter, async (req: AuthRequest, res) => {
  try {
    const address = String(req.params.address ?? '').trim();
    const existing = await db
      .select()
      .from(witnesses)
      .where(eq(witnesses.walletAddress, address))
      .limit(1);
    if (!existing[0] || existing[0].ownerUid !== req.user!.uid) {
      res.status(403).json({ error: 'Only the verified owner may add milestones.' });
      return;
    }

    const parsed = milestoneCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid milestone.' });
      return;
    }

    const [created] = await db
      .insert(milestones)
      .values({
        id: generateId('mls'),
        walletAddress: address,
        type: parsed.data.type,
        date: parsed.data.date,
        note: parsed.data.note,
      })
      .returning();

    res.status(201).json({ milestone: created });
  } catch (error) {
    console.error('POST milestone failed:', error);
    res.status(500).json({ error: 'Unable to add milestone.' });
  }
});

// --- WALLET OWNERSHIP PROOF (CHALLENGE-RESPONSE, NO PASSPHRASE EVER) ---

app.post('/api/verification/challenges', requireAuth, writeLimiter, async (req: AuthRequest, res) => {
  try {
    const parsed = createChallengeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request.' });
      return;
    }

    if (parsed.data.expectedWallet) {
      if (looksLikeSecretOrPassphrase(parsed.data.expectedWallet)) {
        res.status(400).json({
          error:
            'Blocked for your safety: never enter a passphrase or secret key. SAKSI-19 only reads public wallet addresses.',
        });
        return;
      }
      if (!isValidPiPublicAddress(parsed.data.expectedWallet)) {
        res.status(400).json({
          error: 'Expected wallet must be a valid 56-character Pi public address starting with G.',
        });
        return;
      }
    }

    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : undefined,
    );

    const network: PiNetworkMode = parsed.data.network;
    const cfg = getArchiveConfig(network);
    const code = generateChallengeCode();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const [challenge] = await db
      .insert(verificationChallenges)
      .values({
        id: generateId('chl'),
        code,
        ownerUid: user.uid,
        network,
        targetWallet: cfg.targetWallet,
        expectedAmount: cfg.expectedAmount,
        walletAddress: parsed.data.expectedWallet ?? null,
        expiresAt,
        status: 'pending',
      })
      .returning();

    res.status(201).json({
      challenge,
      archiveWalletConfigured: cfg.configured,
      horizonHost: cfg.horizonHost,
    });
  } catch (error) {
    console.error('Create challenge failed:', error);
    res.status(500).json({ error: 'Unable to create verification challenge.' });
  }
});

// Check a pending challenge against Pi Horizon API (real HTTP poll to allowlisted Horizon host)
app.post('/api/verification/challenges/:code/check', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code ?? '').trim().toUpperCase();
    const challenge = await getChallengeByCode(code);
    if (!challenge) {
      res.status(404).json({ error: 'Verification challenge not found.' });
      return;
    }
    if (challenge.ownerUid && challenge.ownerUid !== req.user!.uid) {
      res.status(403).json({ error: 'This challenge belongs to another signed-in account.' });
      return;
    }
    if (challenge.status === 'verified') {
      res.json({ challenge, matched: true, message: 'Already verified on-chain.' });
      return;
    }

    if (new Date(challenge.expiresAt).getTime() < Date.now()) {
      await db
        .update(verificationChallenges)
        .set({ status: 'expired', lastCheckedAt: new Date() })
        .where(eq(verificationChallenges.id, challenge.id));
      res.status(410).json({ error: 'Challenge expired after 15 minutes. Generate a fresh code.' });
      return;
    }

    const network: PiNetworkMode = challenge.network === 'mainnet' ? 'mainnet' : 'testnet';
    const result = await checkHorizonForChallenge({
      network,
      targetWallet: challenge.targetWallet,
      challengeCode: challenge.code,
      expectedAmount: challenge.expectedAmount,
      createdAfter: challenge.createdAt,
    });

    await db
      .update(verificationChallenges)
      .set({ lastCheckedAt: new Date() })
      .where(eq(verificationChallenges.id, challenge.id));

    if (!result.found || !result.sourceAccount || !result.txHash) {
      res.json({
        matched: false,
        challenge: { ...challenge, lastCheckedAt: new Date() },
        checkedTransactions: result.checkedCount ?? 0,
        message:
          result.error ??
          `No matching ${network.toUpperCase()} transaction with memo "${challenge.code}" found yet. Send ${challenge.expectedAmount} Pi and check again.`,
      });
      return;
    }

    if (
      challenge.walletAddress &&
      challenge.walletAddress !== result.sourceAccount
    ) {
      res.status(409).json({
        matched: false,
        error: 'Transaction sender did not match the expected public wallet address.',
      });
      return;
    }

    const [updatedChallenge] = await db
      .update(verificationChallenges)
      .set({
        status: 'verified',
        walletAddress: result.sourceAccount,
        txHash: result.txHash,
        lastCheckedAt: new Date(),
      })
      .where(eq(verificationChallenges.id, challenge.id))
      .returning();

    // Provision permanent Witness record (one wallet = one Witness record)
    const today = new Date().toISOString().slice(0, 10);
    const existingWitness = await db
      .select()
      .from(witnesses)
      .where(eq(witnesses.walletAddress, result.sourceAccount))
      .limit(1);

    if (!existingWitness[0]) {
      await db.insert(witnesses).values({
        walletAddress: result.sourceAccount,
        ownerUid: req.user!.uid,
        displayName: `Pioneer ${result.sourceAccount.slice(0, 6)}`,
        country: 'Unspecified',
        city: 'Unspecified',
        miningStartDate: today,
        eraBadge: deriveEraBadge(today),
        network,
        verifiedAt: new Date(),
        verificationTxHash: result.txHash,
        isSeededExample: false,
      });
    } else if (!existingWitness[0].ownerUid) {
      await db
        .update(witnesses)
        .set({
          ownerUid: req.user!.uid,
          verifiedAt: new Date(),
          verificationTxHash: result.txHash,
        })
        .where(eq(witnesses.walletAddress, result.sourceAccount));
    }

    await recordAuditLog({
      actor: req.user!.email ?? req.user!.uid,
      action: 'WALLET_VERIFIED_ON_CHAIN',
      target: result.sourceAccount,
      details: `Matched ${network} memo ${challenge.code} in tx ${result.txHash.slice(0, 16)}…`,
    });

    res.json({
      matched: true,
      challenge: updatedChallenge,
      walletAddress: result.sourceAccount,
      txHash: result.txHash,
      message: 'Ownership verified on-chain via memo transaction.',
    });
  } catch (error) {
    console.error('Check challenge failed:', error);
    res.status(500).json({ error: 'Unable to check Horizon verification status.' });
  }
});

// List user's active verification challenges
app.get('/api/verification/challenges', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(verificationChallenges)
      .where(eq(verificationChallenges.ownerUid, req.user!.uid))
      .orderBy(desc(verificationChallenges.createdAt))
      .limit(10);
    res.json({ challenges: rows });
  } catch (error) {
    console.error('List challenges failed:', error);
    res.status(500).json({ error: 'Unable to load challenges.' });
  }
});

// --- STORIES & APPEND-ONLY SHA-256 HASH CHAIN ---

app.get('/api/stories', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const era = typeof req.query.era === 'string' ? req.query.era : undefined;
    const country = typeof req.query.country === 'string' ? req.query.country : undefined;
    const verifiedOnly = req.query.verifiedOnly === 'true';

    if (q && looksLikeSecretOrPassphrase(q)) {
      res.status(400).json({
        error:
          'Input blocked for your safety: never paste a passphrase or private key into search.',
      });
      return;
    }

    const items = await listStories({ q, era, country, verifiedOnly });
    res.json({ stories: items });
  } catch (error) {
    console.error('GET /api/stories failed:', error);
    res.status(500).json({ error: 'Unable to load stories.' });
  }
});

app.get('/api/stories/:id', async (req, res) => {
  try {
    const detail = await getStoryDetail(String(req.params.id));
    if (!detail) {
      res.status(404).json({ error: 'Story not found in the archive.' });
      return;
    }
    res.json(detail);
  } catch (error) {
    console.error('GET /api/stories/:id failed:', error);
    res.status(500).json({ error: 'Unable to load story record.' });
  }
});

app.post('/api/stories', requireAuth, writeLimiter, async (req: AuthRequest, res) => {
  try {
    const parsed = storyCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid story payload.' });
      return;
    }

    // Proof-of-wallet gating: caller must own a verified Witness wallet
    const witnessRow = await db
      .select()
      .from(witnesses)
      .where(
        and(
          eq(witnesses.walletAddress, parsed.data.walletAddress),
          eq(witnesses.ownerUid, req.user!.uid),
        ),
      )
      .limit(1);

    if (!witnessRow[0] || !witnessRow[0].verifiedAt) {
      res.status(403).json({
        error:
          'Proof-of-wallet required: verify ownership of this Pi wallet via memo transaction before publishing.',
      });
      return;
    }

    const result = await createStoryWithVersion({
      walletAddress: parsed.data.walletAddress,
      title: parsed.data.title,
      body: parsed.data.body,
      eraTag: parsed.data.eraTag,
      locationLabel: parsed.data.locationLabel,
      photo: parsed.data.photo ?? null,
      actor: req.user!.email ?? req.user!.uid,
    });

    if (result.conflict) {
      res.status(409).json({ error: result.error, existingId: result.existingId });
      return;
    }

    res.status(201).json({ story: result.story });
  } catch (error) {
    console.error('POST /api/stories failed:', error);
    res.status(500).json({ error: 'Unable to publish story.' });
  }
});

// Edit story -> appends new immutable SHA-256 version, never overwrites history
app.put('/api/stories/:id', requireAuth, writeLimiter, async (req: AuthRequest, res) => {
  try {
    const storyId = String(req.params.id);
    const parsed = storyUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' });
      return;
    }

    const existing = await db
      .select()
      .from(stories)
      .where(eq(stories.id, storyId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Story not found.' });
      return;
    }

    const ownerCheck = await db
      .select()
      .from(witnesses)
      .where(eq(witnesses.walletAddress, existing[0].walletAddress))
      .limit(1);

    if (!ownerCheck[0] || ownerCheck[0].ownerUid !== req.user!.uid) {
      res.status(403).json({ error: 'Only the story author may append a new version.' });
      return;
    }

    const updated = await appendStoryVersion({
      storyId,
      title: parsed.data.title,
      body: parsed.data.body,
      locationLabel: parsed.data.locationLabel,
      eraTag: parsed.data.eraTag,
      actor: req.user!.email ?? req.user!.uid,
    });

    res.json({ story: updated });
  } catch (error) {
    console.error('PUT /api/stories/:id failed:', error);
    res.status(500).json({ error: 'Unable to append story version.' });
  }
});

// --- TRANSPARENCY, MERKLE ROOTS, MODERATION & SNAPSHOT EXPORT ---

app.get('/api/transparency', async (_req, res) => {
  try {
    const data = await getTransparencyData();
    res.json({
      ...data,
      ed25519PublicKeyPem: getArchivePublicKeyPem(),
    });
  } catch (error) {
    console.error('GET /api/transparency failed:', error);
    res.status(500).json({ error: 'Unable to load transparency ledger.' });
  }
});

app.post('/api/transparency/recompute', requireAuth, async (req: AuthRequest, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const root = await recomputeMerkleRootForDate(today);
    await recordAuditLog({
      actor: req.user!.email ?? req.user!.uid,
      action: 'MERKLE_ROOT_SEALED',
      target: today,
      details: `Sealed ${root.storyCount} stories under ${root.rootHash.slice(0, 16)}…`,
    });
    res.json({ merkleRoot: root });
  } catch (error) {
    console.error('POST /api/transparency/recompute failed:', error);
    res.status(500).json({ error: 'Unable to compute daily Merkle root.' });
  }
});

app.get('/api/export/snapshot', async (_req, res) => {
  try {
    const snapshot = await exportVerifiableSnapshot();
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="saksi-19-snapshot-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.json(snapshot);
  } catch (error) {
    console.error('Export snapshot failed:', error);
    res.status(500).json({ error: 'Unable to export archive snapshot.' });
  }
});

app.post('/api/reports', optionalAuth, writeLimiter, async (req: AuthRequest, res) => {
  try {
    const parsed = reportCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid report.' });
      return;
    }

    const [created] = await db
      .insert(reports)
      .values({
        id: generateId('rpt'),
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        reporterUid: req.user?.uid ?? null,
        reason: parsed.data.reason,
        status: 'open',
      })
      .returning();

    await recordAuditLog({
      actor: req.user?.email ?? 'community-reader',
      action: 'REPORT_FILED',
      target: `${parsed.data.targetType}:${parsed.data.targetId}`,
      details: parsed.data.reason.slice(0, 120),
    });

    res.status(201).json({ report: created });
  } catch (error) {
    console.error('POST /api/reports failed:', error);
    res.status(500).json({ error: 'Unable to file moderation report.' });
  }
});

// Unified search endpoint across stories and Witnesses
app.get('/api/search', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const era = typeof req.query.era === 'string' ? req.query.era : 'all';
    const country = typeof req.query.country === 'string' ? req.query.country : 'all';
    const verifiedOnly = req.query.verifiedOnly === 'true';

    if (q && looksLikeSecretOrPassphrase(q)) {
      res.status(400).json({
        error:
          'Input blocked for your safety: never paste a passphrase or private key into search.',
      });
      return;
    }

    const [storyResults, witnessResults] = await Promise.all([
      listStories({ q, era, country, verifiedOnly, limit: 40 }),
      listWitnesses({ q, era, country, verifiedOnly }),
    ]);

    res.json({ stories: storyResults, witnesses: witnessResults });
  } catch (error) {
    console.error('GET /api/search failed:', error);
    res.status(500).json({ error: 'Unable to execute archive search.' });
  }
});

// --- VITE DEV MIDDLEWARE / PRODUCTION STATIC SERVING ---
async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAKSI-19 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start SAKSI-19 server:', error);
  process.exit(1);
});
