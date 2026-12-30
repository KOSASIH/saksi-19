import QRCode from 'qrcode';
import { formatShortWallet, sha256Hex } from './crypto.ts';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface CertificateWitnessData {
  walletAddress: string;
  displayName: string;
  country: string;
  city: string;
  miningStartDate: string;
  eraBadge: string;
  kycYear: number | null;
  migrationDate: string | null;
  verifiedAt: Date | null;
  network: string;
  isSeededExample: boolean;
  storyCount: number;
  profileUrl: string;
}

export async function renderWitnessCertificateSvg(
  witness: CertificateWitnessData,
): Promise<string> {
  const fingerprint = sha256Hex(
    `${witness.walletAddress}|${witness.displayName}|${witness.miningStartDate}|${witness.eraBadge}`,
  ).slice(0, 32);

  const qrRaw = await QRCode.toString(witness.profileUrl, {
    type: 'svg',
    margin: 1,
    width: 128,
    color: { dark: '#141824', light: '#FBF9F5' },
  });

  // Extract inner elements of QR SVG safely to nest inside certificate SVG
  const qrMatch = qrRaw.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/);
  const qrViewBox = qrMatch ? qrMatch[1] : '0 0 33 33';
  const qrInner = qrMatch ? qrMatch[2] : '';

  const name = escapeXml(witness.displayName);
  const location = escapeXml(`${witness.city}, ${witness.country}`);
  const era = escapeXml(witness.eraBadge);
  const startDate = escapeXml(witness.miningStartDate);
  const walletShort = escapeXml(formatShortWallet(witness.walletAddress));
  const walletFull = escapeXml(witness.walletAddress);
  const verifiedText = witness.verifiedAt
    ? escapeXml(`Verified ${witness.verifiedAt.toISOString().slice(0, 10)} (${witness.network.toUpperCase()})`)
    : escapeXml('Archive Record — Pending On-Chain Verification');
  const kycLabel = witness.kycYear ? escapeXml(String(witness.kycYear)) : '—';
  const migLabel = witness.migrationDate ? escapeXml(witness.migrationDate) : '—';
  const archiveStamp = escapeXml(fingerprint.toUpperCase().match(/.{1,8}/g)?.join(' · ') ?? fingerprint);
  const statusNote = witness.isSeededExample
    ? 'Example Archive Entry · SAKSI·19'
    : 'Independent Archival Certificate · No Passphrase Ever Requested';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="840" viewBox="0 0 1200 840" role="img" aria-label="SAKSI·19 Pioneer Birth Certificate for ${name}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FCFBF7" />
      <stop offset="100%" stop-color="#F2ECE0" />
    </linearGradient>
    <linearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#8A6420" stop-opacity="0.3" />
      <stop offset="50%" stop-color="#A67C2E" stop-opacity="0.95" />
      <stop offset="100%" stop-color="#8A6420" stop-opacity="0.3" />
    </linearGradient>
  </defs>

  <!-- Parchment ground -->
  <rect width="1200" height="840" fill="url(#bgGrad)" />

  <!-- Subtle archival double hairline frame -->
  <rect x="34" y="34" width="1132" height="772" fill="none" stroke="#181C2A" stroke-width="2" />
  <rect x="46" y="46" width="1108" height="748" fill="none" stroke="#A67C2E" stroke-width="1" />

  <!-- Corner registration ticks -->
  <path d="M56 72 L56 56 L72 56 M1128 56 L1144 56 L1144 72 M56 768 L56 784 L72 784 M1128 784 L1144 784 L1144 768" fill="none" stroke="#5C2D91" stroke-width="1.5" />

  <!-- Header -->
  <text x="600" y="108" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="14" letter-spacing="5" fill="#5C2D91">SAKSI·19 · THE ETERNAL ARCHIVE OF PI PIONEERS</text>
  <line x1="220" y1="128" x2="980" y2="128" stroke="url(#goldLine)" stroke-width="1" />

  <text x="600" y="182" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="44" font-weight="600" fill="#181C2A">Akta Pioneer</text>
  <text x="600" y="212" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="18" fill="#5A5346">Certificate of Verified Presence in the Pioneer Record</text>

  <!-- Witness Name -->
  <text x="600" y="302" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="52" font-weight="700" fill="#181C2A">${name}</text>
  <text x="600" y="340" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="16" letter-spacing="1.5" fill="#5C2D91">${era}  ·  ${location}</text>

  <!-- Ornamental concentric archival seal -->
  <g transform="translate(600, 422)">
    <circle cx="0" cy="0" r="46" fill="none" stroke="#A67C2E" stroke-width="1.5" />
    <circle cx="0" cy="0" r="39" fill="none" stroke="#181C2A" stroke-width="0.75" stroke-dasharray="2 3" />
    <circle cx="0" cy="0" r="28" fill="none" stroke="#A67C2E" stroke-width="1" />
    <text x="0" y="7" text-anchor="middle" font-family="Georgia, serif" font-size="26" font-weight="700" fill="#5C2D91">&#960;</text>
  </g>

  <line x1="120" y1="500" x2="1080" y2="500" stroke="#DDD4C3" stroke-width="1" />

  <!-- Metadata columns -->
  <g font-family="Helvetica, Arial, sans-serif">
    <text x="120" y="540" font-size="11" letter-spacing="2" fill="#70685A">MINING BEGAN</text>
    <text x="120" y="568" font-family="Georgia, serif" font-size="22" fill="#181C2A">${startDate}</text>

    <text x="360" y="540" font-size="11" letter-spacing="2" fill="#70685A">KYC YEAR</text>
    <text x="360" y="568" font-family="Georgia, serif" font-size="22" fill="#181C2A">${kycLabel}</text>

    <text x="530" y="540" font-size="11" letter-spacing="2" fill="#70685A">MAINNET MIGRATION</text>
    <text x="530" y="568" font-family="Georgia, serif" font-size="22" fill="#181C2A">${migLabel}</text>

    <text x="790" y="540" font-size="11" letter-spacing="2" fill="#70685A">STORIES PRESERVED</text>
    <text x="790" y="568" font-family="Georgia, serif" font-size="22" fill="#181C2A">${witness.storyCount}</text>
  </g>

  <!-- Bottom ledger row + QR code -->
  <line x1="120" y1="604" x2="900" y2="604" stroke="#DDD4C3" stroke-width="1" />

  <text x="120" y="640" font-family="Helvetica, Arial, sans-serif" font-size="11" letter-spacing="2" fill="#70685A">BOUND PI PUBLIC WALLET (${walletShort})</text>
  <text x="120" y="666" font-family="Courier, 'Courier New', monospace" font-size="14" fill="#181C2A">${walletFull}</text>

  <text x="120" y="704" font-family="Helvetica, Arial, sans-serif" font-size="11" letter-spacing="2" fill="#70685A">SHA-256 ARCHIVAL FINGERPRINT</text>
  <text x="120" y="728" font-family="Courier, 'Courier New', monospace" font-size="13" fill="#5C2D91">${archiveStamp}</text>

  <text x="120" y="762" font-family="Helvetica, Arial, sans-serif" font-size="12" fill="#5A5346">${verifiedText}  ·  ${escapeXml(statusNote)}</text>

  <!-- Scannable QR code linking to public profile -->
  <g transform="translate(940, 616)">
    <rect x="-8" y="-8" width="144" height="144" fill="#FBF9F5" stroke="#181C2A" stroke-width="1" />
    <svg width="128" height="128" viewBox="${qrViewBox}">${qrInner}</svg>
    <text x="64" y="152" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="10" letter-spacing="1.5" fill="#5A5346">SCAN TO VERIFY</text>
  </g>
</svg>`;
}
