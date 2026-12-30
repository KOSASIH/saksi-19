# SAKSI·19

### The Eternal Archive of Pi Pioneers

> Code can be copied. Verified human memory cannot.

SAKSI·19 preserves the living memory of Pi Network
Pioneers before it disappears: the first mining day in
2019, who invited them, their first phone, the KYC
struggles, mainnet migration, the first transaction,
the first warung that accepted Pi.

Every story is cryptographically bound to the Pioneer's
own Pi wallet address, forming a verified genealogy tree
of one of the largest crypto communities on Earth.

SAKSI·19 is fully independent. It is not submitted to
the Pi Ecosystem, does not depend on Pi SDK approval,
and will never ask for your passphrase.

---

## Why SAKSI·19 exists

The history of Pi is disappearing every day. Old phones
are replaced, screenshots are lost, group chats vanish,
early Pioneers move on. Ten years from now, the founding
stories of this community will be gone unless someone
archives them while the memory is still alive.

SAKSI·19 is that archive. Built by Pioneers, owned by
no company, designed to outlive its builders.

## Core principles

- **Passphrase-free, by design.** The system is incapable
  of receiving your passphrase, private key, or seed.
  There is no field for it. There never will be.
- **Verified, not claimed.** A story belongs to a wallet
  only after that wallet proves ownership on-chain.
- **History is append-only.** Stories are hashed and
  versioned. Edits create new versions, never overwrite
  the past.
- **Time is the moat.** Anyone can copy this code.
  Nobody can copy 100,000 verified memories.
- **Accessible to every Pioneer.** Low-end phones, slow
  connections, assistive technology. Access is part of
  sovereignty.

## How wallet verification works

No passphrase. No private key. No trust required.

1. SAKSI·19 generates a unique 8-character challenge
   code, valid for 15 minutes.
2. The Pioneer sends a tiny Pi transaction to the
   official SAKSI·19 archive wallet, with the challenge
   code as the transaction memo.
3. A background worker watches the Pi Horizon API,
   matches the memo and source account, and marks that
   wallet address as a verified Witness.
4. The verified address becomes the Pioneer's permanent
   archival identity. One wallet, one Witness record.

Current mode: **Pi Testnet**. Mainnet mode activates
only after public testing and security review.

## Features

### Phase 1: The Archive Opens
- Wallet ownership proof via memo transaction
- Witness profile, the Akta Pioneer (Pioneer Birth
  Certificate), with era badge and QR code
- Story publishing with SHA-256 hash chaining
- Public profile pages and full-text search
- Shareable certificate view

### Phase 2: The Living Map
- Genealogy tree: who invited whom, visualized as an
  interactive graph of the Pioneer family
- Living map of Witnesses by city, with a time slider
  from 2019 to today
- Global era timeline overlaid with personal milestones
- PWA with offline story drafting and background sync
- Data Saver Mode for slow connections

### Phase 3: The Eternal Record
- Daily Merkle root transparency log, publicly verifiable
- IPFS-pinned archival copies of every story
- Kitab Pioneer: an annual printed book of the archive,
  each copy carrying the Merkle root of its contents
- Legacy Mode: a Witness designates a legacy contact,
  so the archive outlives the archivist
- Full archive export anyone can mirror and verify

## Era badges

| Badge | Mining started |
| --- | --- |
| Founder Era | 2019 |
| Pioneer Era | 2020 to 2021 |
| Expansion Era | 2022 to 2023 |
| Migration Era | 2024 to 2025 |
| Open Network Era | 2026 and beyond |

## Tech stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS
- **Backend:** Express, TypeScript
- **Database:** PostgreSQL (Cloud SQL), Drizzle ORM
- **Integrity:** SHA-256 hash chains, daily Merkle roots,
  Ed25519 signed attestations
- **Blockchain reads:** Pi Horizon API (Testnet first)
- **Design:** ink navy, parchment, Pi purple and gold.
  A sacred archive meets a modern product.

## Getting started

```bash
git clone https://github.com/KOSASIH/saksi-19.git
cd saksi-19
npm install
cp .env.example .env
npm run dev
```
### Environment variables
```
DATABASE_URL=postgresql://user:password@host:5432/saksi19
ARCHIVE_WALLET_ADDRESS=your_archive_wallet_public_address
PI_NETWORK=testnet
PI_HORIZON_URL=https://api.testnet.minepi.com
SESSION_SECRET=change_me_to_a_long_random_string
Secrets live in environment variables only. Never commit
a real `.env` file. Never commit a passphrase, anywhere,
ever.
```
## Data model
```
Witness(walletAddress, displayName, country, city,
  miningStartDate, invitedByWallet, eraBadge, verifiedAt)
Story(id, walletAddress, title, body, eraTag, status)
StoryVersion(id, storyId, version, bodyHash, prevHash)
Milestone(id, walletAddress, type, date, note)
VerificationChallenge(id, code, expiresAt, status, txHash)
MerkleRoot(date, rootHash, storyCount, signature)
Report(id, targetType, targetId, reason, status)
AuditLog(id, actor, action, target, createdAt)
```

## Security

- No passphrase, private key, or seed is ever requested,
  transmitted, logged, or stored.
- Strict Content Security Policy and input sanitization.
- Rate limiting on verification and publishing.
- Photo uploads are compressed client-side and stripped
  of EXIF location data.
- Public audit log for moderation actions.
- Found a vulnerability? Please open a private security
  advisory instead of a public issue.

## Accessibility

We aim for WCAG 2.2 Level AA. Large tap targets, high
contrast, screen reader labels, keyboard navigation,
reduced motion support, and status never shown by color
alone. See http://ACCESSIBILITY.md.

## Contributing

Pioneers, developers, translators, and archivists are
welcome. Read http://CONTRIBUTING.md, pick an issue, and help
us keep the memory alive. Story contributions happen
inside the app; code contributions happen here.

## Roadmap

- [x] Vision and architecture defined
- [ ] Phase 1: verification, profiles, stories, search
- [ ] Public Testnet opening for first 100 Witnesses
- [ ] Phase 2: genealogy graph and living map
- [ ] Phase 3: Merkle log, IPFS, first Kitab Pioneer
- [ ] Mainnet verification mode, after security review

## Disclaimer

SAKSI·19 is an independent community archive. It is not
affiliated with, endorsed by, or operated by Pi Core
Team or Pi Network. Pi and the Pi logo are trademarks
of their respective owners. Nothing here is financial
advice. Never share your passphrase with anyone,
including anyone claiming to represent SAKSI·19.

## License

MIT. See LICENSE.

---

_Built with patience in Kuningan, West Java, Indonesia,
for Pioneers everywhere._

_Every Pioneer is a witness. Every witness deserves
to be remembered._
