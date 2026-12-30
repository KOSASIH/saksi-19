export type AppView =
  | 'archive'
  | 'stories'
  | 'story'
  | 'genealogy'
  | 'map'
  | 'timeline'
  | 'verify'
  | 'witness'
  | 'ledger'
  | 'search'
  | 'admin';

export type Locale = 'en' | 'id';
export type StoryLanguage = 'en' | 'id' | 'other';

export interface WitnessSummary {
  walletAddress: string;
  displayName: string;
  country: string;
  city: string;
  miningStartDate: string;
  invitedByWallet: string | null;
  inviteClaimDisputed?: boolean;
  inviteClaimDisputedReason?: string | null;
  eraBadge: string;
  kycYear: number | null;
  migrationDate: string | null;
  firstPhone: string | null;
  firstTransactionStory: string | null;
  bio: string | null;
  legacyContact: string | null;
  network: string;
  verifiedAt: string | null;
  verificationTxHash: string | null;
  isSeededExample: boolean;
  storyCount?: number;
  inviteeCount?: number;
  ancestorCount?: number;
  descendantCount?: number;
  generation?: number;
  fingerprint?: string;
}

export interface StoryListItem {
  id: string;
  title: string;
  body: string;
  language?: string;
  eraTag: string;
  locationLabel: string;
  coverImage: string | null;
  currentVersion: number;
  latestHash: string;
  createdAt: string;
  updatedAt?: string;
  walletAddress: string;
  witnessName: string;
  witnessCity: string;
  witnessCountry: string;
  witnessEra: string;
  verifiedAt: string | null;
  isSeededExample: boolean;
}

export interface StoryVersionRecord {
  id: string;
  storyId: string;
  version: number;
  title: string;
  body: string;
  bodyHash: string;
  prevVersionHash: string | null;
  createdAt: string;
}

export interface PhotoRecord {
  id: string;
  storyId: string;
  mimeType: string;
  width: number;
  height: number;
  caption: string | null;
  sha256: string;
  dataUrl: string;
}

export interface MilestoneRecord {
  id: string;
  walletAddress: string;
  type: string;
  date: string;
  note: string;
}

export interface GlobalMilestoneRecord {
  id: string;
  year: number;
  date: string;
  eraTag: string;
  titleEn: string;
  titleId: string;
  descriptionEn: string;
  descriptionId: string;
  category: string;
}

export interface GenealogyNode {
  id: string;
  name: string;
  city: string;
  country: string;
  eraBadge: string;
  miningStartDate: string;
  verified: boolean;
  disputed: boolean;
  isSeededExample: boolean;
  ancestorCount: number;
  descendantCount: number;
  generation: number;
}

export interface GenealogyEdge {
  source: string;
  target: string;
  disputed: boolean;
}

export interface MerkleRootRecord {
  date: string;
  rootHash: string;
  storyCount: number;
  signature: string;
  publicKeyPem: string;
  computedAt: string;
  signatureValid?: boolean;
  leaves?: string[];
}

export interface AuditLogRecord {
  id: string;
  actor: string;
  action: string;
  target: string;
  details: string | null;
  createdAt: string;
}

export interface ArchiveOverview {
  stats: {
    witnessCount: number;
    storyCount: number;
    countryCount: number;
    eraCount: number;
  };
  countries: { country: string; count: number }[];
  eras: { era: string; count: number }[];
  latestMerkleRoot: MerkleRootRecord | null;
  featuredStories: StoryListItem[];
  recentAudit: AuditLogRecord[];
}

export interface VerificationChallenge {
  id: string;
  code: string;
  network: 'testnet' | 'mainnet';
  targetWallet: string;
  expectedAmount: string;
  walletAddress: string | null;
  expiresAt: string;
  status: 'pending' | 'verified' | 'expired';
  txHash: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
}

export const ERA_OPTIONS = [
  'Founder Era 2019',
  'Pioneer Era 2020-2021',
  'Expansion Era 2022-2023',
  'Migration Era 2024-2025',
  'Open Network Era 2026+',
] as const;

export function eraLabel(dateOrEra: string): string {
  if (
    dateOrEra === 'Founder Era 2019' ||
    dateOrEra === '2019 Founder Era'
  ) {
    return 'Founder Era 2019';
  }
  if (
    dateOrEra === 'Pioneer Era 2020-2021' ||
    dateOrEra === '2020 Early Era' ||
    dateOrEra === '2021 Testnet Era'
  ) {
    return 'Pioneer Era 2020-2021';
  }
  if (
    dateOrEra === 'Expansion Era 2022-2023' ||
    dateOrEra === '2022 Enclosed Era' ||
    dateOrEra === '2023 Builder Era'
  ) {
    return 'Expansion Era 2022-2023';
  }
  if (
    dateOrEra === 'Migration Era 2024-2025' ||
    dateOrEra === '2024 Migration Era' ||
    dateOrEra === '2025 Open Network Era'
  ) {
    return 'Migration Era 2024-2025';
  }
  return 'Open Network Era 2026+';
}

export function storyLanguageLabel(lang?: string): string {
  if (lang === 'id') return 'Bahasa Indonesia';
  if (lang === 'other') return 'Original Language';
  return 'English';
}

export function shortWallet(wallet: string): string {
  if (wallet.length < 14) return wallet;
  return `${wallet.slice(0, 6)}…${wallet.slice(-6)}`;
}

export function shortHash(hash: string): string {
  if (hash.length < 18) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

export function formatArchivalDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function readingMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function looksLikeSecret(input: string): boolean {
  const trimmed = input.trim();
  if (/^S[A-Z2-7]{55}$/.test(trimmed)) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if ([12, 15, 18, 24].includes(words.length) && words.every((w) => /^[a-z]+$/.test(w))) {
    return true;
  }
  return false;
}

export function slugifyWitnessName(name: string): string {
  const cleaned = name
    .replace(/\(\s*example\s*\)/gi, '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'pioneer';
}

