import crypto from 'node:crypto';

const CHALLENGE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let cachedKeyPair: { privateKey: crypto.KeyObject; publicKeyPem: string } | null = null;

function getArchiveSigningKeys(): {
  privateKey: crypto.KeyObject;
  publicKeyPem: string;
} {
  if (cachedKeyPair) return cachedKeyPair;

  const envPem = process.env['ARCHIVE_ED25519_PRIVATE_KEY']?.trim();
  if (envPem) {
    try {
      const normalized = envPem.replace(/\\n/g, '\n');
      const privateKey = crypto.createPrivateKey(normalized);
      const publicKey = crypto.createPublicKey(privateKey);
      const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
      cachedKeyPair = { privateKey, publicKeyPem };
      return cachedKeyPair;
    } catch (error) {
      console.error('Invalid ARCHIVE_ED25519_PRIVATE_KEY, falling back to ephemeral Ed25519 keypair:', error);
    }
  }

  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  cachedKeyPair = { privateKey, publicKeyPem };
  return cachedKeyPair;
}

export function getArchivePublicKeyPem(): string {
  return getArchiveSigningKeys().publicKeyPem;
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(12).toString('hex')}`;
}

export function generateChallengeCode(): string {
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += CHALLENGE_ALPHABET[bytes[i] % CHALLENGE_ALPHABET.length];
  }
  return code;
}

export function computeStoryVersionHash(params: {
  storyId: string;
  version: number;
  title: string;
  body: string;
  prevVersionHash: string | null;
}): string {
  const canonical = JSON.stringify({
    v: params.version,
    storyId: params.storyId,
    title: params.title.trim(),
    body: params.body.trim(),
    prev: params.prevVersionHash ?? 'GENESIS',
  });
  return sha256Hex(canonical);
}

export function computeDuplicateFingerprint(title: string, body: string): string {
  const norm = `${title} ${body}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return sha256Hex(norm);
}

export function computeMerkleRoot(leafHashes: string[]): string {
  if (leafHashes.length === 0) {
    return sha256Hex('SAKSI-19-EMPTY-MERKLE-DAY');
  }
  let level = [...leafHashes].sort();
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : left;
      next.push(sha256Hex(`${left}:${right}`));
    }
    level = next;
  }
  return level[0];
}

export function buildMerkleProof(
  leafHashes: string[],
  targetHash: string,
): { sibling: string; position: 'left' | 'right' }[] | null {
  const sorted = [...leafHashes].sort();
  let idx = sorted.indexOf(targetHash);
  if (idx === -1) return null;

  const proof: { sibling: string; position: 'left' | 'right' }[] = [];
  let level = sorted;
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : left;
      if (i === idx) {
        proof.push({ sibling: right, position: 'right' });
        idx = Math.floor(i / 2);
      } else if (i + 1 === idx) {
        proof.push({ sibling: left, position: 'left' });
        idx = Math.floor(i / 2);
      }
      next.push(sha256Hex(`${left}:${right}`));
    }
    level = next;
  }
  return proof;
}

export function verifyMerkleProof(
  targetHash: string,
  proof: { sibling: string; position: 'left' | 'right' }[],
  expectedRoot: string,
): boolean {
  let current = targetHash;
  for (const step of proof) {
    if (step.position === 'right') {
      current = sha256Hex(`${current}:${step.sibling}`);
    } else {
      current = sha256Hex(`${step.sibling}:${current}`);
    }
  }
  return current === expectedRoot;
}

export function signMerkleRoot(date: string, rootHash: string, storyCount: number): {
  signature: string;
  publicKeyPem: string;
} {
  const { privateKey, publicKeyPem } = getArchiveSigningKeys();
  const payload = Buffer.from(`SAKSI-19|${date}|${rootHash}|${storyCount}`, 'utf8');
  const sig = crypto.sign(null, payload, privateKey);
  return {
    signature: sig.toString('base64'),
    publicKeyPem,
  };
}

export function verifyMerkleSignature(
  date: string,
  rootHash: string,
  storyCount: number,
  signatureBase64: string,
  publicKeyPem: string,
): boolean {
  try {
    const payload = Buffer.from(`SAKSI-19|${date}|${rootHash}|${storyCount}`, 'utf8');
    const sig = Buffer.from(signatureBase64, 'base64');
    return crypto.verify(null, payload, publicKeyPem, sig);
  } catch {
    return false;
  }
}

export function isValidPiPublicAddress(address: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(address.trim());
}

export function looksLikeSecretOrPassphrase(value: string): boolean {
  const trimmed = value.trim();
  if (/^S[A-Z2-7]{55}$/.test(trimmed)) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 12 || words.length === 15 || words.length === 18 || words.length === 24) {
    if (words.every((w) => /^[a-z]+$/.test(w))) return true;
  }
  return false;
}

export function deriveEraBadge(miningStartDate: string): string {
  const year = Number(miningStartDate.slice(0, 4));
  if (!Number.isFinite(year) || year <= 2019) return '2019 Founder Era';
  if (year === 2020) return '2020 Early Era';
  if (year === 2021) return '2021 Testnet Era';
  if (year === 2022) return '2022 Enclosed Era';
  if (year === 2023) return '2023 Builder Era';
  if (year === 2024) return '2024 Migration Era';
  if (year === 2025) return '2025 Open Network Era';
  return `${year} Archive Era`;
}

export function formatShortWallet(wallet: string): string {
  if (wallet.length < 12) return wallet;
  return `${wallet.slice(0, 6)}…${wallet.slice(-6)}`;
}
