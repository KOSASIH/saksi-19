import type { Locale } from './types';

export interface CopyDictionary {
  safetyBanner: string;
  navArchive: string;
  navStories: string;
  navGenealogy: string;
  navMap: string;
  navTimeline: string;
  navVerify: string;
  navLedger: string;
  navSearch: string;
  navAdmin: string;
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
  installApp: string;
  installIosTitle: string;
  installIosSteps: string;
  offlineNotice: string;
  draftSavedOffline: string;
  syncingDrafts: string;
  draftsSynced: string;
  saveDraftOffline: string;
  storyLanguageLabel: string;
  shareCopyLink: string;
  shareCopied: string;
  shareTextEn: string;
  shareTextId: string;
  genealogyKicker: string;
  genealogyTitle: string;
  genealogySubtitle: string;
  mapKicker: string;
  mapTitle: string;
  mapSubtitle: string;
  mapDataSaverNote: string;
  timelineKicker: string;
  timelineTitle: string;
  timelineSubtitle: string;
  adminKicker: string;
  adminTitle: string;
  reportWitness: string;
  reportStory: string;
  disputeClaim: string;
  removeClaim: string;
  ancestors: string;
  descendants: string;
  generation: string;
}

export const COPY: Record<Locale, CopyDictionary> = {
  en: {
    safetyBanner:
      'SAKSI·19 will never ask for your passphrase, private key, or seed phrase.',
    navArchive: 'Archive',
    navStories: 'Stories',
    navGenealogy: 'Genealogy',
    navMap: 'Map',
    navTimeline: 'Timeline',
    navVerify: 'Verify',
    navLedger: 'Ledger',
    navSearch: 'Search',
    navAdmin: 'Admin',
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
    installApp: 'Install App',
    installIosTitle: 'Install SAKSI·19 on iOS',
    installIosSteps:
      'Tap the Share icon in Safari, then choose “Add to Home Screen” to read and draft stories offline.',
    offlineNotice:
      'You are offline. Previously visited profiles and stories remain readable, and new story drafts are saved locally.',
    draftSavedOffline: 'Draft saved locally on this device. It will sync automatically when you reconnect.',
    syncingDrafts: 'Back online — syncing offline story drafts…',
    draftsSynced: 'Offline story draft(s) published and hashed.',
    saveDraftOffline: 'Save Draft Offline',
    storyLanguageLabel: 'Story Language',
    shareCopyLink: 'Copy Link',
    shareCopied: 'Link Copied',
    shareTextEn:
      'My verified Pioneer memory is permanently preserved in SAKSI·19 (Akta Pioneer). Inspect my public archival certificate:',
    shareTextId:
      'Ingatan Pioneer terverifikasi saya tersimpan abadi di SAKSI·19 (Akta Pioneer). Lihat sertifikat arsip publik saya:',
    genealogyKicker: 'Silsilah Pioneer · Verified Lineage Graph',
    genealogyTitle: 'The Genealogy Tree of Verified Witnesses',
    genealogySubtitle:
      'Explore invitation lineage across eras. Every link requires a verified inviter, forbids cycles, and can be disputed or removed by the named inviter.',
    mapKicker: 'Peta Saksi · City-Level Privacy Map',
    mapTitle: 'The Living Map of Pi Pioneers',
    mapSubtitle:
      'City-level Witness clusters and community-approved first merchants and warung. Exact coordinates are never stored or displayed.',
    mapDataSaverNote:
      'Data Saver Mode is active — the interactive map is disabled and replaced with this lightweight country ledger.',
    timelineKicker: 'Global History & Era Classification',
    timelineTitle: 'Era Timeline of Pi Network',
    timelineSubtitle:
      'Major community and protocol milestones from 2019 onward, alongside the five archival eras automatically assigned from each Witness mining start date.',
    adminKicker: 'Curatorial & Moderation Console',
    adminTitle: 'Archive Administration',
    reportWitness: 'Report Profile',
    reportStory: 'Report Story',
    disputeClaim: 'Dispute',
    removeClaim: 'Remove',
    ancestors: 'Ancestors',
    descendants: 'Descendants',
    generation: 'Generation',
  },
  id: {
    safetyBanner:
      'SAKSI·19 tidak akan pernah meminta frasa sandi (passphrase), kunci pribadi, atau seed phrase Anda.',
    navArchive: 'Arsip',
    navStories: 'Kisah',
    navGenealogy: 'Silsilah',
    navMap: 'Peta',
    navTimeline: 'Linimasa',
    navVerify: 'Verifikasi',
    navLedger: 'Buku Besar',
    navSearch: 'Cari',
    navAdmin: 'Admin',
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
    installApp: 'Pasang Aplikasi',
    installIosTitle: 'Pasang SAKSI·19 di iOS',
    installIosSteps:
      'Ketuk ikon Bagikan di Safari, lalu pilih “Tambahkan ke Layar Utama” untuk membaca dan menulis draf kisah secara offline.',
    offlineNotice:
      'Anda sedang offline. Profil dan kisah yang pernah dibuka tetap dapat dibaca, dan draf baru disimpan di perangkat ini.',
    draftSavedOffline: 'Draf tersimpan di perangkat ini. Akan disinkronkan otomatis saat kembali online.',
    syncingDrafts: 'Kembali online — menyinkronkan draf kisah offline…',
    draftsSynced: 'Draf kisah offline berhasil diterbitkan dan di-hash.',
    saveDraftOffline: 'Simpan Draf Offline',
    storyLanguageLabel: 'Bahasa Kisah',
    shareCopyLink: 'Salin Tautan',
    shareCopied: 'Tautan Disalin',
    shareTextEn:
      'My verified Pioneer memory is permanently preserved in SAKSI·19 (Akta Pioneer). Inspect my public archival certificate:',
    shareTextId:
      'Ingatan Pioneer terverifikasi saya tersimpan abadi di SAKSI·19 (Akta Pioneer). Lihat sertifikat arsip publik saya:',
    genealogyKicker: 'Silsilah Pioneer · Grafik Garis Keturunan Terverifikasi',
    genealogyTitle: 'Pohon Silsilah para Saksi Terverifikasi',
    genealogySubtitle:
      'Jelajahi silsilah undangan lintas era. Setiap tautan wajib berasal dari pengundang terverifikasi, anti-siklus, dan dapat disanggah atau dihapus oleh pengundang.',
    mapKicker: 'Peta Saksi · Peta Privasi Tingkat Kota',
    mapTitle: 'Peta Hidup para Pioneer Pi',
    mapSubtitle:
      'Klaster Saksi tingkat kota serta merchant dan warung pertama yang disetujui kurator. Koordinat presisi tidak pernah disimpan atau ditampilkan.',
    mapDataSaverNote:
      'Mode Hemat Data aktif — peta interaktif dinonaktifkan dan diganti dengan daftar negara ringan ini.',
    timelineKicker: 'Sejarah Global & Klasifikasi Era',
    timelineTitle: 'Linimasa Era Pi Network',
    timelineSubtitle:
      'Tonggak komunitas dan protokol utama sejak 2019, bersama lima era arsip yang otomatis diberikan dari tanggal mulai menambang setiap Saksi.',
    adminKicker: 'Konsol Kurasi & Moderasi',
    adminTitle: 'Administrasi Arsip',
    reportWitness: 'Laporkan Profil',
    reportStory: 'Laporkan Kisah',
    disputeClaim: 'Sanggah',
    removeClaim: 'Hapus',
    ancestors: 'Leluhur',
    descendants: 'Keturunan',
    generation: 'Generasi',
  },
};
