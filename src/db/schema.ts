import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('pioneer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const witnesses = pgTable(
  'witnesses',
  {
    walletAddress: text('wallet_address').primaryKey(),
    ownerUid: text('owner_uid').references(() => users.uid),
    displayName: text('display_name').notNull(),
    country: text('country').notNull(),
    city: text('city').notNull(),
    miningStartDate: text('mining_start_date').notNull(), // YYYY-MM-DD
    invitedByWallet: text('invited_by_wallet'),
    eraBadge: text('era_badge').notNull(),
    kycYear: integer('kyc_year'),
    migrationDate: text('migration_date'),
    firstTransactionStory: text('first_transaction_story'),
    firstPhone: text('first_phone'),
    bio: text('bio'),
    legacyContact: text('legacy_contact'),
    network: text('network').notNull().default('testnet'), // 'testnet' | 'mainnet'
    verifiedAt: timestamp('verified_at'),
    verificationTxHash: text('verification_tx_hash'),
    inviteClaimDisputed: boolean('invite_claim_disputed').notNull().default(false),
    inviteClaimDisputedReason: text('invite_claim_disputed_reason'),
    isSeededExample: boolean('is_seeded_example').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('witnesses_country_idx').on(table.country),
    index('witnesses_era_idx').on(table.eraBadge),
    index('witnesses_invited_by_idx').on(table.invitedByWallet),
    index('witnesses_owner_uid_idx').on(table.ownerUid),
  ],
);

export const stories = pgTable(
  'stories',
  {
    id: text('id').primaryKey(),
    walletAddress: text('wallet_address')
      .notNull()
      .references(() => witnesses.walletAddress, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    language: text('language').notNull().default('en'),
    eraTag: text('era_tag').notNull(),
    locationLabel: text('location_label').notNull(),
    coverImage: text('cover_image'),
    status: text('status').notNull().default('published'), // 'published' | 'flagged' | 'removed'
    currentVersion: integer('current_version').notNull().default(1),
    latestHash: text('latest_hash').notNull(),
    duplicateFingerprint: text('duplicate_fingerprint').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('stories_wallet_idx').on(table.walletAddress),
    index('stories_era_idx').on(table.eraTag),
    index('stories_status_idx').on(table.status),
    index('stories_created_at_idx').on(table.createdAt),
  ],
);

export const storyVersions = pgTable(
  'story_versions',
  {
    id: text('id').primaryKey(),
    storyId: text('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    bodyHash: text('body_hash').notNull(),
    prevVersionHash: text('prev_version_hash'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('story_versions_story_idx').on(table.storyId)],
);

export const photos = pgTable(
  'photos',
  {
    id: text('id').primaryKey(),
    storyId: text('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull(),
    ipfsCid: text('ipfs_cid'),
    mimeType: text('mime_type').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    caption: text('caption'),
    sha256: text('sha256').notNull(),
    dataUrl: text('data_url').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('photos_story_idx').on(table.storyId)],
);

export const milestones = pgTable(
  'milestones',
  {
    id: text('id').primaryKey(),
    walletAddress: text('wallet_address')
      .notNull()
      .references(() => witnesses.walletAddress, { onDelete: 'cascade' }),
    type: text('type').notNull(), // 'mining_start' | 'kyc_verified' | 'migration' | 'first_tx' | 'first_merchant' | 'meetup' | 'custom'
    date: text('date').notNull(), // YYYY-MM-DD
    note: text('note').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('milestones_wallet_idx').on(table.walletAddress)],
);

export const globalMilestones = pgTable(
  'global_milestones',
  {
    id: text('id').primaryKey(),
    year: integer('year').notNull(),
    date: text('date').notNull(), // YYYY-MM-DD
    eraTag: text('era_tag').notNull(),
    titleEn: text('title_en').notNull(),
    titleId: text('title_id').notNull(),
    descriptionEn: text('description_en').notNull(),
    descriptionId: text('description_id').notNull(),
    category: text('category').notNull().default('protocol'), // 'protocol' | 'community' | 'migration'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('global_milestones_year_idx').on(table.year)],
);

export const merchantMarkers = pgTable(
  'merchant_markers',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    category: text('category').notNull().default('warung'), // 'warung' | 'merchant' | 'meetup'
    city: text('city').notNull(),
    country: text('country').notNull(),
    yearAccepted: integer('year_accepted').notNull(),
    description: text('description').notNull(),
    submittedByWallet: text('submitted_by_wallet')
      .notNull()
      .references(() => witnesses.walletAddress, { onDelete: 'cascade' }),
    status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('merchant_markers_status_idx').on(table.status),
    index('merchant_markers_year_idx').on(table.yearAccepted),
  ],
);

export const verificationChallenges = pgTable(
  'verification_challenges',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    ownerUid: text('owner_uid').references(() => users.uid),
    network: text('network').notNull().default('testnet'),
    targetWallet: text('target_wallet').notNull(),
    expectedAmount: text('expected_amount').notNull(),
    walletAddress: text('wallet_address'),
    expiresAt: timestamp('expires_at').notNull(),
    status: text('status').notNull().default('pending'), // 'pending' | 'verified' | 'expired'
    txHash: text('tx_hash'),
    lastCheckedAt: timestamp('last_checked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('challenges_code_idx').on(table.code),
    index('challenges_status_idx').on(table.status),
  ],
);

export const merkleRoots = pgTable('merkle_roots', {
  date: text('date').primaryKey(), // YYYY-MM-DD
  rootHash: text('root_hash').notNull(),
  storyCount: integer('story_count').notNull(),
  leafHashesJson: text('leaf_hashes_json').notNull(),
  signature: text('signature').notNull(),
  publicKeyPem: text('public_key_pem').notNull(),
  computedAt: timestamp('computed_at').defaultNow().notNull(),
});

export const reports = pgTable(
  'reports',
  {
    id: text('id').primaryKey(),
    targetType: text('target_type').notNull(), // 'story' | 'witness' | 'corroboration' | 'dispute'
    targetId: text('target_id').notNull(),
    reporterUid: text('reporter_uid').references(() => users.uid),
    reason: text('reason').notNull(),
    status: text('status').notNull().default('open'), // 'open' | 'dismissed' | 'removed'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('reports_status_idx').on(table.status)],
);

export const corroborations = pgTable(
  'corroborations',
  {
    id: text('id').primaryKey(),
    storyId: text('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    // Nullable when displayMode is 'anonymous_with_proof' so identity remains sealed
    witnessWallet: text('witness_wallet').references(() => witnesses.walletAddress, {
      onDelete: 'set null',
    }),
    // Server-side ownership reference only; never returned in public API responses
    authorUid: text('author_uid').references(() => users.uid),
    relationship: text('relationship').notNull(), // 'saw_directly' | 'heard_from_source' | 'family_member' | 'same_location' | 'researcher'
    note: text('note'),
    displayMode: text('display_mode').notNull().default('full_name'), // 'full_name' | 'initials' | 'anonymous_with_proof'
    publicDisplayLabel: text('public_display_label').notNull(),
    // SHA-256 salted commitment proving a real independent identity without exposing PII
    identityCommitmentHash: text('identity_commitment_hash').notNull(),
    // City-level only; exact street addresses and live GPS are never stored
    city: text('city').notNull(),
    country: text('country').notNull(),
    // Optional hashed household grouping used transparently to score diversity honestly
    householdGroupHash: text('household_group_hash'),
    // Explicit consent required before publicly naming a living person from Genealogy
    livingPersonConsent: boolean('living_person_consent').notNull().default(false),
    statementHash: text('statement_hash').notNull(),
    ledgerSignature: text('ledger_signature').notNull(),
    merkleDate: text('merkle_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull().default('active'), // 'active' | 'flagged' | 'removed'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('corroborations_story_idx').on(table.storyId),
    index('corroborations_wallet_idx').on(table.witnessWallet),
    index('corroborations_merkle_date_idx').on(table.merkleDate),
    index('corroborations_status_idx').on(table.status),
    index('corroborations_story_author_idx').on(table.storyId, table.authorUid),
  ],
);

export const storyDisputes = pgTable(
  'story_disputes',
  {
    id: text('id').primaryKey(),
    storyId: text('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    // Optional link if the dispute targets a specific corroboration instead of the whole story
    targetCorroborationId: text('target_corroboration_id').references(
      () => corroborations.id,
      { onDelete: 'set null' },
    ),
    disputerWallet: text('disputer_wallet').references(() => witnesses.walletAddress, {
      onDelete: 'set null',
    }),
    // Server-side ownership reference only; never returned in public API responses
    authorUid: text('author_uid').references(() => users.uid),
    displayMode: text('display_mode').notNull().default('full_name'), // 'full_name' | 'initials' | 'anonymous_with_proof'
    publicDisplayLabel: text('public_display_label').notNull(),
    identityCommitmentHash: text('identity_commitment_hash').notNull(),
    city: text('city').notNull(),
    country: text('country').notNull(),
    livingPersonConsent: boolean('living_person_consent').notNull().default(false),
    reasonCategory: text('reason_category').notNull(), // 'timeline_mismatch' | 'location_mismatch' | 'identity_concern' | 'missing_context' | 'other'
    reason: text('reason').notNull(),
    statementHash: text('statement_hash').notNull(),
    ledgerSignature: text('ledger_signature').notNull(),
    merkleDate: text('merkle_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull().default('open'), // 'open' | 'reviewed' | 'upheld_note' | 'resolved' | 'removed'
    moderatorNote: text('moderator_note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('story_disputes_story_idx').on(table.storyId),
    index('story_disputes_target_corroboration_idx').on(table.targetCorroborationId),
    index('story_disputes_status_idx').on(table.status),
    index('story_disputes_merkle_date_idx').on(table.merkleDate),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    target: text('target').notNull(),
    details: text('details'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_logs_created_at_idx').on(table.createdAt)],
);

export const witnessesRelations = relations(witnesses, ({ many }) => ({
  stories: many(stories),
  milestones: many(milestones),
  merchantMarkers: many(merchantMarkers),
  corroborations: many(corroborations),
  disputes: many(storyDisputes),
}));

export const storiesRelations = relations(stories, ({ one, many }) => ({
  witness: one(witnesses, {
    fields: [stories.walletAddress],
    references: [witnesses.walletAddress],
  }),
  versions: many(storyVersions),
  photos: many(photos),
  corroborations: many(corroborations),
  disputes: many(storyDisputes),
}));

export const corroborationsRelations = relations(corroborations, ({ one, many }) => ({
  story: one(stories, {
    fields: [corroborations.storyId],
    references: [stories.id],
  }),
  witness: one(witnesses, {
    fields: [corroborations.witnessWallet],
    references: [witnesses.walletAddress],
  }),
  disputes: many(storyDisputes),
}));

export const storyDisputesRelations = relations(storyDisputes, ({ one }) => ({
  story: one(stories, {
    fields: [storyDisputes.storyId],
    references: [stories.id],
  }),
  targetCorroboration: one(corroborations, {
    fields: [storyDisputes.targetCorroborationId],
    references: [corroborations.id],
  }),
  disputer: one(witnesses, {
    fields: [storyDisputes.disputerWallet],
    references: [witnesses.walletAddress],
  }),
}));

export const storyVersionsRelations = relations(storyVersions, ({ one }) => ({
  story: one(stories, {
    fields: [storyVersions.storyId],
    references: [stories.id],
  }),
}));

export const photosRelations = relations(photos, ({ one }) => ({
  story: one(stories, {
    fields: [photos.storyId],
    references: [stories.id],
  }),
}));

export const milestonesRelations = relations(milestones, ({ one }) => ({
  witness: one(witnesses, {
    fields: [milestones.walletAddress],
    references: [witnesses.walletAddress],
  }),
}));
