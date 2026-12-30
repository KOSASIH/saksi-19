import { eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  globalMilestones,
  merchantMarkers,
  merkleRoots,
  milestones,
  photos,
  stories,
  storyVersions,
  witnesses,
} from './schema.ts';
import {
  computeDuplicateFingerprint,
  computeStoryVersionHash,
  deriveEraBadge,
  generateId,
  sha256Hex,
} from '../lib/crypto.ts';
import { recomputeMerkleRootForDate, recordAuditLog } from './archive.ts';

interface ExampleWitnessDef {
  walletAddress: string;
  displayName: string;
  country: string;
  city: string;
  miningStartDate: string;
  invitedByWallet: string | null;
  kycYear: number | null;
  migrationDate: string | null;
  firstPhone: string;
  firstTransactionStory: string;
  bio: string;
  language: 'en' | 'id' | 'other';
  storyTitle: string;
  storyBody: string;
  coverImage: string | null;
  storyDate: string;
}

const ROOT_WALLET = 'GAAK2X7R4M5P2Q5W7E3T6Y2U4I7O2A2S5D7F2G4H7J2K3L6Z7X2C5V2B';

/**
 * 12 clearly-labeled EXAMPLE Witnesses across Indonesia, Philippines, Vietnam,
 * Nigeria, and Brazil spanning 2019–2026 in a 4-generation genealogy tree.
 * Strictly insert-only: never deletes or overwrites existing records.
 */
export const EXAMPLE_WITNESSES: ExampleWitnessDef[] = [
  // Generation 1 (Root)
  {
    walletAddress: ROOT_WALLET,
    displayName: 'Bapak Hendra Wijaya (EXAMPLE)',
    country: 'Indonesia',
    city: 'Bandung',
    miningStartDate: '2019-04-12',
    invitedByWallet: null,
    kycYear: 2022,
    migrationDate: '2022-07-19',
    firstPhone: 'Xiaomi Redmi Note 5',
    firstTransactionStory:
      'Traded 2 kg of Priangan coffee beans with a fellow teacher in Dago using our very first Mainnet transfer.',
    bio: 'EXAMPLE — Retired vocational school teacher documenting the earliest Pioneer study circles in West Java.',
    language: 'en',
    storyTitle: 'The Morning We Downloaded Pi on a Cracked Redmi Note 5',
    storyBody:
      'In April 2019, our school break room in Bandung smelled of wet rain and black robusta coffee. A former student stopped by my desk and showed me a small purple circle on a screen.\n\nWhen the first phone finally died in 2021, I realized the memory of those mornings deserved a permanent book.',
    coverImage: '/src/assets/images/story_first_phone_1798632156085.jpg',
    storyDate: '2025-11-12T07:00:00Z',
  },
  // Generation 2 (invited by Hendra)
  {
    walletAddress: 'GH4C3FQZRYWDAG6J4TOQZA5EOTAGUUYTNH4C3FQZRYWDAG6J4TOQZA5E',
    displayName: 'Ibu Sari Lestari (EXAMPLE)',
    country: 'Indonesia',
    city: 'Yogyakarta',
    miningStartDate: '2019-11-03',
    invitedByWallet: ROOT_WALLET,
    kycYear: 2022,
    migrationDate: '2022-09-14',
    firstPhone: 'Samsung Galaxy J7 Prime',
    firstTransactionStory:
      'Sold hand-drawn batik scarves to two visiting university lecturers who insisted on paying part in Pi.',
    bio: 'EXAMPLE — Batik artisan and small warung keeper near Malioboro.',
    language: 'id',
    storyTitle: 'Kopi Tubruk dan Lingkaran Pertama di Malioboro',
    storyBody:
      'Malam itu hujan turun tipis di Yogyakarta. Bapak Hendra menelepon dan bercerita tentang buku catatan digital yang tidak membutuhkan mesin mahal.\n\nKami tidak berharap kaya dalam semalam; kami hanya ingin menjadi saksi bahwa komunitas kecil di gang sempit pun bisa ikut membangun masa depan.',
    coverImage: '/src/assets/images/story_warung_trade_1798632156339.jpg',
    storyDate: '2025-11-18T10:00:00Z',
  },
  {
    walletAddress: 'G7I5KISIE4Z2YITABHV4UZIPRIRMFGPL47I5KISIE4Z2YITABHV4UZIP',
    displayName: 'Mateo Reyes (EXAMPLE)',
    country: 'Philippines',
    city: 'Manila',
    miningStartDate: '2020-03-18',
    invitedByWallet: ROOT_WALLET,
    kycYear: 2023,
    migrationDate: '2023-02-05',
    firstPhone: 'OPPO A5s',
    firstTransactionStory:
      'Bought freshly baked pandesal and brewed coffee from a neighbor who joined our barangay chat.',
    bio: 'EXAMPLE — Community organizer who introduced Pioneers across Metro Manila during the 2020 lockdown.',
    language: 'en',
    storyTitle: 'Quiet Taps During the Manila Lockdown',
    storyBody:
      'Every afternoon in March 2020, the street outside my window fell silent. Checking in with our small mining circle became the one steady rhythm that reminded me we were still connected across cities and oceans.\n\nYears later, my first local pandesal trade felt like closing a long circle of trust.',
    coverImage: '/src/assets/images/story_community_meetup_1798632156522.jpg',
    storyDate: '2025-12-01T08:00:00Z',
  },
  {
    walletAddress: 'GTZYZZBHSK6O475Y54KO77LD2KPO5ARFHTZYZZBHSK6O475Y54KO77LD',
    displayName: 'Nguyen Minh Anh (EXAMPLE)',
    country: 'Vietnam',
    city: 'Ho Chi Minh City',
    miningStartDate: '2020-09-22',
    invitedByWallet: ROOT_WALLET,
    kycYear: 2023,
    migrationDate: '2023-05-20',
    firstPhone: 'iPhone 7 Plus',
    firstTransactionStory:
      'Shared a plate of banh mi with an engineer at a District 1 meetup after testing our first wallet transfer.',
    bio: 'EXAMPLE — Software translator hosting Pioneer education workshops in Ho Chi Minh City.',
    language: 'en',
    storyTitle: 'First Transfer Over Iced Milk Coffee in District 1',
    storyBody:
      'We sat on low plastic stools beside motorbikes humming past. When the test confirmation appeared on both screens simultaneously, nobody cheered loudly—we just smiled, raised our ca phe sua da, and knew we had witnessed something quiet and real.',
    coverImage: null,
    storyDate: '2025-12-05T09:30:00Z',
  },
  // Generation 3
  {
    walletAddress: 'G6SJY37KHQYYNGX6YDYMUD6MKKOKLORRO6SJY37KHQYYNGX6YDYMUD6M',
    displayName: 'Dimas Pratama (EXAMPLE)',
    country: 'Indonesia',
    city: 'Surabaya',
    miningStartDate: '2021-06-14',
    invitedByWallet: 'GH4C3FQZRYWDAG6J4TOQZA5EOTAGUUYTNH4C3FQZRYWDAG6J4TOQZA5E',
    kycYear: 2023,
    migrationDate: '2023-10-12',
    firstPhone: 'Realme C11',
    firstTransactionStory:
      'Paid for motorcycle oil change at a friend’s workshop in Rungkut after my migration cleared.',
    bio: 'EXAMPLE — Delivery rider and grassroots merchant advocate in East Java.',
    language: 'id',
    storyTitle: 'Menunggu Antrean KYC di Sela Orderan Surabaya',
    storyBody:
      'Siang hari di Surabaya selalu terik. Di bawah pohon rindang sambil menunggu pesanan masuk, saya sering membuka aplikasi untuk melihat apakah KYC saya sudah disetujui.\n\nSaat akhirnya berhasil, orang pertama yang saya kabari adalah Ibu Sari.',
    coverImage: null,
    storyDate: '2025-12-10T11:00:00Z',
  },
  {
    walletAddress: 'G36CCGB6A2O46DNGWKZISMIBXGGUA6S6F36CCGB6A2O46DNGWKZISMIB',
    displayName: 'Chidinma Okafor (EXAMPLE)',
    country: 'Nigeria',
    city: 'Lagos',
    miningStartDate: '2021-12-29',
    invitedByWallet: 'G7I5KISIE4Z2YITABHV4UZIPRIRMFGPL47I5KISIE4Z2YITABHV4UZIP',
    kycYear: 2024,
    migrationDate: '2024-03-11',
    firstPhone: 'Tecno Spark 5',
    firstTransactionStory:
      'Exchanged handmade beaded earrings with a classmate in Yaba during our first campus meetup.',
    bio: 'EXAMPLE — University student and campus educator in Lagos.',
    language: 'en',
    storyTitle: 'Candlelight Battery and Big Dreams in Yaba',
    storyBody:
      'Power cuts were common in our hostel, so we kept our phones charged on small solar banks just enough for evening study and our daily check-in.\n\nWhat stayed with me was never the numbers—it was teaching twelve friends how to stay safe and never share a passphrase.',
    coverImage: null,
    storyDate: '2025-12-14T14:00:00Z',
  },
  {
    walletAddress: 'GHGYLRTOBTDSCUHOU34PADDKAKPAKHXLHHGYLRTOBTDSCUHOU34PADDK',
    displayName: 'Elena Santos (EXAMPLE)',
    country: 'Philippines',
    city: 'Cebu City',
    miningStartDate: '2022-05-10',
    invitedByWallet: 'G7I5KISIE4Z2YITABHV4UZIPRIRMFGPL47I5KISIE4Z2YITABHV4UZIP',
    kycYear: 2024,
    migrationDate: '2024-06-22',
    firstPhone: 'Vivo Y12',
    firstTransactionStory:
      'Bought a small sack of mangoes for my grandmother from a local seller accepting Pi.',
    bio: 'EXAMPLE — Elementary school librarian in Cebu City.',
    language: 'en',
    storyTitle: 'The Mango Basket My Grandmother Kept',
    storyBody:
      'My grandmother laughed when I told her I bought sweet Cebu mangoes using a phone community built by strangers around the world.\n\nShe kept the woven basket beside her chair and still asks how my friends in Indonesia and Nigeria are doing.',
    coverImage: null,
    storyDate: '2025-12-18T06:45:00Z',
  },
  {
    walletAddress: 'GQTJDWMV5NFMWL3CC6Q5ZTRWEK5JFBITLQTJDWMV5NFMWL3CC6Q5ZTRW',
    displayName: 'Tran Duc Huy (EXAMPLE)',
    country: 'Vietnam',
    city: 'Da Nang',
    miningStartDate: '2022-10-08',
    invitedByWallet: 'GTZYZZBHSK6O475Y54KO77LD2KPO5ARFHTZYZZBHSK6O475Y54KO77LD',
    kycYear: 2024,
    migrationDate: '2024-09-02',
    firstPhone: 'Samsung Galaxy A12',
    firstTransactionStory:
      'Repaired a tourist’s bicycle tire in exchange for coffee and a test wallet memo.',
    bio: 'EXAMPLE — Coastal café owner near My Khe Beach in Da Nang.',
    language: 'en',
    storyTitle: 'Sea Breeze and Our First Written Receipt',
    storyBody:
      'Before the big headlines arrived, we ran a tiny paper guestbook in our Da Nang café where every visiting Pioneer signed the city they came from.\n\nSAKSI·19 feels like that same guestbook, only now the ink cannot be washed away by time.',
    coverImage: null,
    storyDate: '2025-12-20T09:00:00Z',
  },
  {
    walletAddress: 'GTBQ43LGRPROYAM3KSML54IIAQAI43TGRTBQ43LGRPROYAM3KSML54II',
    displayName: 'Lucas Ferreira (EXAMPLE)',
    country: 'Brazil',
    city: 'Sao Paulo',
    miningStartDate: '2023-07-19',
    invitedByWallet: 'GH4C3FQZRYWDAG6J4TOQZA5EOTAGUUYTNH4C3FQZRYWDAG6J4TOQZA5E',
    kycYear: 2024,
    migrationDate: '2025-01-16',
    firstPhone: 'Motorola Moto G8',
    firstTransactionStory:
      'Traded roasted Minas Gerais coffee beans with an architect friend in Vila Madalena.',
    bio: 'EXAMPLE — Music producer connecting Latin American Pioneers across São Paulo.',
    language: 'en',
    storyTitle: 'Coffee Beans Across Two Hemispheres',
    storyBody:
      'Ibu Sari and I met through a translation thread in 2023 and promised we would preserve a story together one day—one bag of Java coffee, one bag of Minas Gerais.\n\nEvery time I tap record in my studio, I remember how small beginnings cross borders.',
    coverImage: null,
    storyDate: '2025-12-22T18:20:00Z',
  },
  // Generation 4
  {
    walletAddress: 'GIYLBSWBEW7LAPEJYVBJ2BJMNFTLSUKKQIYLBSWBEW7LAPEJYVBJ2BJM',
    displayName: 'Putri Rahmadani (EXAMPLE)',
    country: 'Indonesia',
    city: 'Makassar',
    miningStartDate: '2024-04-02',
    invitedByWallet: 'G6SJY37KHQYYNGX6YDYMUD6MKKOKLORRO6SJY37KHQYYNGX6YDYMUD6M',
    kycYear: 2025,
    migrationDate: '2025-02-28',
    firstPhone: 'Xiaomi Redmi 12',
    firstTransactionStory:
      'Ordered custom tote bags printed with our local study group name near Losari Beach.',
    bio: 'EXAMPLE — Nursing student preserving family migration stories in South Sulawesi.',
    language: 'id',
    storyTitle: 'Senja di Pantai Losari Bersama Generasi Keempat',
    storyBody:
      'Saat bergabung pada 2024, banyak orang bilang saya terlambat. Namun melihat silsilah dari Bandung ke Yogyakarta ke Surabaya hingga Makassar membuat saya sadar bahwa sejarah masih terus ditulis.\n\nSetiap suara baru tetap berharga.',
    coverImage: null,
    storyDate: '2025-12-24T12:00:00Z',
  },
  {
    walletAddress: 'GEOQ2HRRTUQYPL7M6GI2USQG35CY33C2MEOQ2HRRTUQYPL7M6GI2USQG',
    displayName: 'Tunde Adeyemi (EXAMPLE)',
    country: 'Nigeria',
    city: 'Enugu',
    miningStartDate: '2025-02-24',
    invitedByWallet: 'G36CCGB6A2O46DNGWKZISMIBXGGUA6S6F36CCGB6A2O46DNGWKZISMIB',
    kycYear: 2025,
    migrationDate: '2025-06-15',
    firstPhone: 'Infinix Hot 30',
    firstTransactionStory:
      'Paid for solar lamp maintenance with a local technician who had been mining since 2021.',
    bio: 'EXAMPLE — Radio repair technician joining right after Open Network transition.',
    language: 'en',
    storyTitle: 'The Day Open Network Arrived in Enugu',
    storyBody:
      'I listened to Chidinma explain the rules carefully before I installed anything: no shortcuts, no promises, never hand your passphrase to anyone.\n\nJoining in February 2025 felt less like arriving at a finish line and more like opening a new chapter.',
    coverImage: null,
    storyDate: '2025-12-26T15:00:00Z',
  },
  {
    walletAddress: 'G6GEMYRD3SIAYFYU5CJRGDWTBCCOVPXEG6GEMYRD3SIAYFYU5CJRGDWT',
    displayName: 'Camila Oliveira (EXAMPLE)',
    country: 'Brazil',
    city: 'Sao Paulo',
    miningStartDate: '2026-03-14',
    invitedByWallet: 'GTBQ43LGRPROYAM3KSML54IIAQAI43TGRTBQ43LGRPROYAM3KSML54II',
    kycYear: 2026,
    migrationDate: null,
    firstPhone: 'Samsung Galaxy A35',
    firstTransactionStory:
      'Signed my first public archival story on Pi Day 2026 as a fourth-generation Witness.',
    bio: 'EXAMPLE — Documentary photographer archiving the Open Network generation in Brazil.',
    language: 'en',
    storyTitle: 'Why I Still Wrote My First Memory in 2026',
    storyBody:
      'Some archives only honor the founders who came first. I love that SAKSI·19 gives the newest Pioneer in 2026 the exact same immutable page as someone who started in 2019.\n\nCode can be copied. Verified memory cannot.',
    coverImage: null,
    storyDate: '2026-03-14T16:00:00Z',
  },
];

export async function seedExampleWitnessesInsertOnly(actor = 'example-seeder') {
  let insertedWitnesses = 0;
  let insertedStories = 0;

  for (const w of EXAMPLE_WITNESSES) {
    const existing = await db
      .select({ walletAddress: witnesses.walletAddress })
      .from(witnesses)
      .where(eq(witnesses.walletAddress, w.walletAddress))
      .limit(1);

    if (!existing[0]) {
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
          legacyContact: null,
          network: 'testnet',
          verifiedAt: new Date(w.storyDate),
          verificationTxHash: sha256Hex(`example-tx:${w.walletAddress}`),
          isSeededExample: true,
        })
        .onConflictDoNothing();
      insertedWitnesses += 1;

      const msRows = [
        {
          id: generateId('mls'),
          walletAddress: w.walletAddress,
          type: 'mining_start',
          date: w.miningStartDate,
          note: `EXAMPLE — Began mining on ${w.firstPhone}.`,
        },
      ];
      if (w.migrationDate) {
        msRows.push({
          id: generateId('mls'),
          walletAddress: w.walletAddress,
          type: 'migration',
          date: w.migrationDate,
          note: `EXAMPLE — Completed migration in ${w.country}.`,
        });
      }
      await db.insert(milestones).values(msRows).onConflictDoNothing();
    }

    // Insert story strictly if no story exists yet for this example Witness
    const existingStory = await db
      .select({ id: stories.id })
      .from(stories)
      .where(eq(stories.walletAddress, w.walletAddress))
      .limit(1);

    if (!existingStory[0]) {
      const storyId = `sty_ex_${sha256Hex(w.walletAddress).slice(0, 16)}`;
      const createdAt = new Date(w.storyDate);
      const bodyHash = computeStoryVersionHash({
        storyId,
        version: 1,
        title: w.storyTitle,
        body: w.storyBody,
        prevVersionHash: null,
      });

      await db
        .insert(stories)
        .values({
          id: storyId,
          walletAddress: w.walletAddress,
          title: w.storyTitle,
          body: w.storyBody,
          language: w.language,
          eraTag: deriveEraBadge(w.miningStartDate),
          locationLabel: `${w.city}, ${w.country}`,
          coverImage: w.coverImage,
          status: 'published',
          currentVersion: 1,
          latestHash: bodyHash,
          duplicateFingerprint: computeDuplicateFingerprint(w.storyTitle, w.storyBody),
          createdAt,
          updatedAt: createdAt,
        })
        .onConflictDoNothing();

      await db
        .insert(storyVersions)
        .values({
          id: `stv_ex_${sha256Hex(storyId).slice(0, 16)}`,
          storyId,
          version: 1,
          title: w.storyTitle,
          body: w.storyBody,
          bodyHash,
          prevVersionHash: null,
          createdAt,
        })
        .onConflictDoNothing();

      insertedStories += 1;
    }
  }

  if (insertedWitnesses > 0 || insertedStories > 0) {
    await recomputeMerkleRootForDate(new Date().toISOString().slice(0, 10));
    await recordAuditLog({
      actor,
      action: 'EXAMPLE_WITNESSES_SEEDED',
      target: 'DEMO_ARCHIVE',
      details: `Insert-only seed added ${insertedWitnesses} EXAMPLE Witnesses and ${insertedStories} stories.`,
    });
  }

  return { insertedWitnesses, insertedStories };
}

/**
 * One-click admin removal of demo-only records.
 * STRICTLY deletes only rows with isSeededExample = true. Never touches real Witness records.
 */
export async function purgeExampleWitnesses(actor: string) {
  const demoRows = await db
    .select({ walletAddress: witnesses.walletAddress })
    .from(witnesses)
    .where(eq(witnesses.isSeededExample, true));

  const wallets = demoRows.map((r) => r.walletAddress);
  if (wallets.length === 0) {
    return { removedWitnesses: 0, removedStories: 0 };
  }

  const demoStories = await db
    .select({ id: stories.id })
    .from(stories)
    .where(inArray(stories.walletAddress, wallets));
  const storyIds = demoStories.map((s) => s.id);

  if (storyIds.length > 0) {
    await db.delete(photos).where(inArray(photos.storyId, storyIds));
    await db.delete(storyVersions).where(inArray(storyVersions.storyId, storyIds));
    await db.delete(stories).where(inArray(stories.id, storyIds));
  }

  await db.delete(milestones).where(inArray(milestones.walletAddress, wallets));
  await db.delete(witnesses).where(eq(witnesses.isSeededExample, true));

  await recomputeMerkleRootForDate(new Date().toISOString().slice(0, 10));
  await recordAuditLog({
    actor,
    action: 'EXAMPLE_DATA_PURGED',
    target: 'DEMO_ARCHIVE',
    details: `Admin removed ${wallets.length} EXAMPLE Witnesses and ${storyIds.length} demo stories.`,
  });

  return { removedWitnesses: wallets.length, removedStories: storyIds.length };
}

export async function exportFullArchiveBackup() {
  const [
    allWitnesses,
    allStories,
    allStoryVersions,
    allMilestones,
    allMerkleRoots,
    allGlobalMilestones,
    allMerchantMarkers,
    allAuditLogs,
  ] = await Promise.all([
    db.select().from(witnesses),
    db.select().from(stories),
    db.select().from(storyVersions),
    db.select().from(milestones),
    db.select().from(merkleRoots),
    db.select().from(globalMilestones),
    db.select().from(merchantMarkers),
    db.select().from(auditLogs),
  ]);

  const payload = {
    schema: 'saksi19-full-backup-v2',
    exportedAt: new Date().toISOString(),
    counts: {
      witnesses: allWitnesses.length,
      stories: allStories.length,
      storyVersions: allStoryVersions.length,
      milestones: allMilestones.length,
      merkleRoots: allMerkleRoots.length,
      globalMilestones: allGlobalMilestones.length,
      merchantMarkers: allMerchantMarkers.length,
      auditLogs: allAuditLogs.length,
    },
    data: {
      witnesses: allWitnesses.map((w) => ({
        ...w,
        ownerUid: undefined, // Never export private Auth UIDs
      })),
      stories: allStories,
      storyVersions: allStoryVersions,
      milestones: allMilestones,
      merkleRoots: allMerkleRoots,
      globalMilestones: allGlobalMilestones,
      merchantMarkers: allMerchantMarkers,
      auditLogs: allAuditLogs,
    },
  };

  const digestSha256 = sha256Hex(JSON.stringify(payload.data));
  return { ...payload, integritySha256: digestSha256 };
}
