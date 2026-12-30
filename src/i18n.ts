import type { Locale } from './types';

export const COPY: Record<
  Locale,
  {
    safetyBanner: string;
    navArchive: string;
    navStories: string;
    navVerify: string;
    navLedger: string;
    navSearch: string;
    signIn: string;
    signOut: string;
    heroKicker: string;
    heroTitle: string;
    heroSubtitle: string;
    heroPrimaryCta: string;
    heroSecondaryCta: string;
    dataSaverOn: string;
    dataSaverOff: string;
    lightMode: string;
    darkMode: string;
    verifiedLabel: string;
    exemplarNote: string;
    readOnlyLookupTitle: string;
    readOnlyLookupPlaceholder: string;
    lookupButton: string;
    publishStory: string;
    downloadCertificateSvg: string;
    downloadCertificatePng: string;
    printCertificate: string;
    exportSnapshot: string;
  }
> = {
  en: {
    safetyBanner:
      'SAKSI·19 will never ask for your passphrase, private key, or seed phrase.',
    navArchive: 'Archive',
    navStories: 'Stories',
    navVerify: 'Verify',
    navLedger: 'Ledger',
    navSearch: 'Search',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    heroKicker: 'SAKSI·19 · The Eternal Archive of Pi Pioneers',
    heroTitle: 'The living memory of Pi Pioneers, bound to time.',
    heroSubtitle:
      'Every story is anchored to a verified public wallet without touching secrets, chained with SHA-256 history, and sealed inside a daily Ed25519-signed Merkle ledger.',
    heroPrimaryCta: 'Verify My Wallet',
    heroSecondaryCta: 'Read the Stories',
    dataSaverOn: 'Data Saver On',
    dataSaverOff: 'Data Saver',
    lightMode: 'Light',
    darkMode: 'Dark',
    verifiedLabel: 'Verified',
    exemplarNote: 'Example Archive Entry',
    readOnlyLookupTitle: 'Inspect Any Public Pi Address (Read-Only)',
    readOnlyLookupPlaceholder: 'Paste a public G... wallet address',
    lookupButton: 'View Record',
    publishStory: 'Publish Story',
    downloadCertificateSvg: 'Download SVG',
    downloadCertificatePng: 'Download PNG',
    printCertificate: 'Print Certificate',
    exportSnapshot: 'Export Verifiable Snapshot',
  },
  id: {
    safetyBanner:
      'SAKSI·19 tidak akan pernah meminta frasa sandi (passphrase), kunci pribadi, atau seed phrase Anda.',
    navArchive: 'Arsip',
    navStories: 'Kisah',
    navVerify: 'Verifikasi',
    navLedger: 'Buku Besar',
    navSearch: 'Cari',
    signIn: 'Masuk',
    signOut: 'Keluar',
    heroKicker: 'SAKSI·19 · Arsip Abadi para Pioneer Pi',
    heroTitle: 'Ingatan hidup para Pioneer Pi, terikat pada waktu.',
    heroSubtitle:
      'Setiap kisah ditambatkan ke alamat dompet publik terverifikasi tanpa menyentuh rahasia, dirangkai dengan rantai hash SHA-256, dan disegel dalam akar Merkle bertanda tangan Ed25519 setiap hari.',
    heroPrimaryCta: 'Verifikasi Dompet Saya',
    heroSecondaryCta: 'Baca Kisah',
    dataSaverOn: 'Hemat Data Aktif',
    dataSaverOff: 'Hemat Data',
    lightMode: 'Terang',
    darkMode: 'Gelap',
    verifiedLabel: 'Terverifikasi',
    exemplarNote: 'Contoh Entri Arsip',
    readOnlyLookupTitle: 'Periksa Alamat Publik Pi (Baca-Saja)',
    readOnlyLookupPlaceholder: 'Tempel alamat dompet publik G...',
    lookupButton: 'Lihat Catatan',
    publishStory: 'Terbitkan Kisah',
    downloadCertificateSvg: 'Unduh SVG',
    downloadCertificatePng: 'Unduh PNG',
    printCertificate: 'Cetak Sertifikat',
    exportSnapshot: 'Ekspor Snapshot Terverifikasi',
  },
};
