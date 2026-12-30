import { z } from 'zod';
import { isValidPiPublicAddress, looksLikeSecretOrPassphrase } from './crypto.ts';

export const safeString = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((val) => !looksLikeSecretOrPassphrase(val), {
      message: 'Never enter a passphrase, seed phrase, or private secret key.',
    });

export const piAddressSchema = z
  .string()
  .trim()
  .refine((val) => !looksLikeSecretOrPassphrase(val), {
    message:
      'Blocked for your safety: this looks like a private secret key or passphrase. SAKSI-19 only accepts public G... addresses.',
  })
  .refine((val) => isValidPiPublicAddress(val), {
    message: 'Enter a valid 56-character Pi public wallet address starting with G.',
  });

export const createChallengeSchema = z.object({
  network: z.enum(['testnet', 'mainnet']).default('testnet'),
  expectedWallet: z.string().trim().optional(),
});

export const witnessProfileSchema = z.object({
  displayName: safeString(80),
  country: safeString(60),
  city: safeString(80),
  miningStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  invitedByWallet: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || isValidPiPublicAddress(v), {
      message: 'Inviter must be a valid public G... Pi address.',
    }),
  kycYear: z.number().int().min(2019).max(2030).optional().nullable(),
  migrationDate: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), {
      message: 'Use YYYY-MM-DD date format.',
    }),
  firstPhone: z.string().trim().max(80).optional().nullable(),
  firstTransactionStory: z.string().trim().max(1200).optional().nullable(),
  bio: z.string().trim().max(600).optional().nullable(),
  legacyContact: z.string().trim().max(120).optional().nullable(),
});

export const storyCreateSchema = z.object({
  walletAddress: piAddressSchema,
  title: safeString(140),
  body: safeString(12000),
  language: z.enum(['en', 'id', 'other']).default('en'),
  eraTag: z.enum([
    'Founder Era 2019',
    'Pioneer Era 2020-2021',
    'Expansion Era 2022-2023',
    'Migration Era 2024-2025',
    'Open Network Era 2026+',
    '2019 Founder Era',
    '2020 Early Era',
    '2021 Testnet Era',
    '2022 Enclosed Era',
    '2023 Builder Era',
    '2024 Migration Era',
    '2025 Open Network Era',
    '2026 Archive Era',
  ]),
  locationLabel: safeString(100),
  photo: z
    .object({
      dataUrl: z
        .string()
        .max(1_800_000)
        .refine(
          (val) =>
            val.startsWith('data:image/jpeg;base64,') ||
            val.startsWith('data:image/png;base64,') ||
            val.startsWith('data:image/webp;base64,'),
          'Only JPEG, PNG, or WebP compressed images are permitted.',
        ),
      width: z.number().int().min(1).max(4096),
      height: z.number().int().min(1).max(4096),
      caption: z.string().trim().max(200).optional().nullable(),
    })
    .optional()
    .nullable(),
});

export const storyUpdateSchema = z.object({
  title: safeString(140),
  body: safeString(12000),
  language: z.enum(['en', 'id', 'other']).optional(),
  locationLabel: safeString(100).optional(),
  eraTag: z
    .enum([
      'Founder Era 2019',
      'Pioneer Era 2020-2021',
      'Expansion Era 2022-2023',
      'Migration Era 2024-2025',
      'Open Network Era 2026+',
      '2019 Founder Era',
      '2020 Early Era',
      '2021 Testnet Era',
      '2022 Enclosed Era',
      '2023 Builder Era',
      '2024 Migration Era',
      '2025 Open Network Era',
      '2026 Archive Era',
    ])
    .optional(),
});

export const reportCreateSchema = z.object({
  targetType: z.enum(['story', 'witness']),
  targetId: z.string().trim().min(1).max(120),
  reason: safeString(500),
});

export const milestoneCreateSchema = z.object({
  type: z.enum([
    'mining_start',
    'kyc_verified',
    'migration',
    'first_tx',
    'first_merchant',
    'meetup',
    'custom',
  ]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  note: safeString(240),
});

export const inviteDisputeSchema = z.object({
  action: z.enum(['dispute', 'remove']),
  reason: z.string().trim().max(300).optional(),
});

export const merchantMarkerCreateSchema = z.object({
  name: safeString(100),
  category: z.enum(['warung', 'merchant', 'meetup']),
  city: safeString(80),
  country: safeString(60),
  yearAccepted: z.number().int().min(2019).max(2030),
  description: safeString(500),
  submittedByWallet: piAddressSchema,
});

export const globalMilestoneUpsertSchema = z.object({
  year: z.number().int().min(2019).max(2030),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  eraTag: safeString(60),
  titleEn: safeString(120),
  titleId: safeString(120),
  descriptionEn: safeString(600),
  descriptionId: safeString(600),
  category: z.enum(['protocol', 'community', 'migration']).default('protocol'),
});

export const moderationDecisionSchema = z.object({
  action: z.enum(['approve', 'reject', 'dismiss', 'soft_delete']),
  note: z.string().trim().max(240).optional(),
});
