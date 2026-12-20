# Campus Board

> **Category:** II · Identity, Access & Communication
> **Network:** tips work with any shielded address (mainnet or testnet). ZcashMe sign-in is implemented for mainnet, but the hackathon demo uses the labelled demo account (see *ZcashMe status* below).

![Campus Board: say it your way](docs/screenshots/hero.png)

![Feed: identity badges, verified-only thread, "Who's talking" bar](docs/screenshots/feed.png)

## ⏱ For judges: 3 minutes

```
git clone https://github.com/Moserokak/zcash-build-weekend.git && cd zcash-build-weekend
cp .env.example .env          # then set DEMO_LOGIN=1 in .env
npm run seed && npm start     # Node 22.13+, no npm install needed
```
Open http://localhost:3000 and try:

| # | Do this | You should see | What it proves |
| --- | --- | --- | --- |
| 1 | Write a post, tick **Only verified accounts can reply**, publish | A "Verified replies only" stamp lands on the post | Access is decided per thread |
| 2 | Click **Reply** on it | "Only verified accounts can reply here", with a sign-in button. The server returns 403 for any other reply | The rule is enforced by the server, not hidden by the page |
| 3 | Click **Demo sign-in** (top right), reply | The reply goes through, labelled **DEMO (not verified)**, and the **Who's talking** bar appears | Demo identities are never shown as verified |
| 4 | Post as **Pseudonym** `snow_fox`, then post as `Snow_Fox` from a private window | The first post shows `snow_fox #xxxxxxxx`; the second is refused: "This pseudonym is protected by its owner" | A nickname belongs to a key made in the author's browser |
| 5 | Post as **Pseudonym** with tip address `zcash.me/yoshi`, click **Tip** | "tips → zcash.me/yoshi ✓" from the public zcash.me directory; amount in **₸** or ZEC, ZIP-321 QR, and "check that the address starts with … and ends with …" | Readers see where the money goes and can catch a swapped address |
| 6 | Click **Message privately** on the same post | Type a message: it goes into the **encrypted memo** of a 0.0001 ZEC payment (byte counter up to 512) | Private messages travel inside Zcash; this server never receives them |
| 7 | Switch **РУС / ҚАЗ** | The whole page and the posts switch language | Built for Kazakhstan campuses |
| 8 | With `SEAL_ADDRESS` set: as the demo account, post and click **Seal on Zcash** | Fingerprint, memo and a ZIP-321 QR; after a txid, a "Sealed" tag whose check breaks if you edit one word | Official answers can't be quietly rewritten |
| 9 | `npm test` | `pass 41, fail 0` | Includes a test that the database has no column for IPs, emails or phones and stores none |

### ✅ What's verified (real Zcash testnet transaction)
A post on the board was **sealed with a real shielded transaction on Zcash testnet** (Dec 20, 2026), sent from Zingo PC 3.1.1:

| | |
| --- | --- |
| Transaction | [`04b3f2a5ce72c4676aa534fd5fe16803a98af9eae9d5578dc712bb9081d531b4`](https://testnet.zcashexplorer.app/transactions/04b3f2a5ce72c4676aa534fd5fe16803a98af9eae9d5578dc712bb9081d531b4) |
| Block | 4765756 (testnet), fully shielded (Ironwood → Ironwood), 0.0001 TAZ + 0.00002 TAZ fee |
| Encrypted memo | `CampusBoard seal #675 sha256:f3a3a80417fd33660647ac27d5d7a0ccc342f396e1992ff3d44b8d1ae6d2affb` |
| Receiving address | `utest13qv6rsffltjh7hx98002tr7j98986a8aq4fftn66ef6j9tddvrz7es306a3cf55gpgrh9x00cnvq30kuncedf4skuwyca2lrk569h5m3` (the board's `SEAL_ADDRESS`) |
| Proof file | [`docs/proofs/seal-675-testnet.json`](docs/proofs/seal-675-testnet.json): run `npm run verify -- docs/proofs/seal-675-testnet.json` |
| Funding | testnet faucet payment [`a2a6244e…e4e5f4a0`](https://testnet.zcashexplorer.app/transactions/a2a6244e70dd9a6a077927b30453ef85ebb81f93624deb32eb82780ce4e5f4a0) (0.125 TAZ) |

The explorer shows only that a shielded transaction exists: amount, sender and memo are encrypted. The memo is visible in the receiving wallet (screenshot below), and the proof file shows that this memo is the fingerprint of post #675's exact text, author and time.

| In the wallet: the decrypted memo | In the explorer: shielded, mined |
| --- | --- |
| ![Zingo PC shows the memo CampusBoard seal #675 sha256:f3a3…](docs/proofs/seal-675-wallet.png) | ![Testnet explorer: transaction 04b3f2a5…, block 4765756, shielded](docs/proofs/seal-675-explorer.png) |

`.env.example` presets this testnet address as `SEED_TIP_ADDRESS` and `SEAL_ADDRESS`, so after `cp .env.example .env && npm run seed` every **Tip** and **Message privately** QR in the demo is a working testnet payment request (to the project owner's wallet; TAZ has no value). Put your own address there to receive them yourself.

### Why Zcash is essential (not decoration)
- **Private tips and messages need a shielded memo.** On a transparent chain every tip would publish who supports whom, and a "private message" would be readable by anyone. With Zcash the amount, the sender and the memo are encrypted: only the author's wallet sees them, and this server never touches them.
- **A verified badge needs proof of a wallet, not an email.** ZcashMe proves control of a unified address with a shielded payment and a one-time code in an encrypted memo. No password, no phone number.
- **An answer that can't be rewritten needs a block.** A sealed post's fingerprint sits in a mined Zcash transaction, so neither the author nor the site admin can change the words later.

A campus message board where every post chooses **how its author is identified**:

| Level | What readers see | What the server stores |
| --- | --- | --- |
| 🕶 **Anonymous** | Only the text | Text + time. No IP, no account, even if you are signed in |
| 🎭 **Pseudonym** | A nickname (+ optional *unverified* tip address) | Text, time, nickname, tip address |
| ✅ **Verified Zcash** | ZcashMe name, avatar and a verified unified address | Same, from ZcashMe's verified claims |

Readers can **tip authors in ZEC** with a ZIP-321 payment link / QR code. Spam is limited with rate limits, a honeypot field, community reports, and a moderator delete.

Posts live on five **boards**: 🏛 Campus, 📚 Study, 🛏 Dorms, 🛒 Market and 🎉 Clubs & events, with a tab and a counter for each.

Anyone can **reply** to a post, and each reply again picks its own identity level (so an anonymous question can get a verified answer that readers can tip).

**₸ Tips in tenge:** the tip dialog takes the amount in tenge (default 1 000 ₸) or ZEC. The server fetches the ZEC/KZT rate from CoinGecko (cached 10 minutes, readers' browsers never call it) and the QR asks for the matching ZEC amount, rounded to whole zatoshis.

**💛 Tips to a zcash.me profile** (Identity): instead of pasting a long address, a pseudonymous author can write `zcash.me/name`. The server looks the name up in the public [zcash.me](https://zcash.me) directory (key-less `GET /api/lookup/{name}`, the same directory behind ZcashMe), stores the address that profile published there and shows *"💛 tips → zcash.me/name ✓"* (✓ = zcash.me says the owner verified that address). The compose form previews the profile before posting. This proves **where the money goes**, not who wrote the post, and the UI says exactly that, so naming someone else's profile gains nothing: the tips would go to them.

**✉️ Private messages through Zcash** (Communication): every post with a tip address also has **Message privately**. The reader writes a message; the browser puts it into the **encrypted memo** of a tiny shielded payment (default 0.0001 ZEC) to the author's address and shows it as a ZIP-321 QR code / wallet link. The memo is `<message>` + `— via Campus Board, post #N` and, if the reader wants an answer, `Reply-to: <their shielded address>`; a byte counter keeps it within Zcash's 512-byte memo. The message is built in the reader's browser and **never sent to this server**: there is no inbox table to leak, and only the author's wallet can decrypt it. Both dialogs also show an **address check** ("starts with … ends with …") so a reader can spot clipboard malware that swaps the address before sending.

**🔏 Sealed answers** (Records on Zcash): a signed-in author can seal a post or reply. The app computes the SHA-256 fingerprint of the exact post (`src/seal.js`) and shows a ZIP-321 QR code for a tiny shielded transaction (default 0.0001 ZEC) whose **encrypted memo** is `CampusBoard seal #<id> sha256:<fingerprint>`. The author pastes the transaction ID back; the post gets a *"🔏 Sealed on Zcash"* tag. Anyone can open it and download a **proof file** (JSON) that checks out offline with `npm run verify -- proof.json`; the page says whether the stored text still matches the sealed fingerprint, links the transaction in a block explorer, and lets readers **edit the text and watch the fingerprint break** (recomputed in their own browser). The memo is read in any Zcash wallet holding the receiving address's viewing key (the board's `SEAL_ADDRESS`, whose viewing key the operator publishes). Useful for official answers ("exams are NOT moved"): neither the author nor the site admin can quietly rewrite them later.

**🔒 Verified-only threads** (Access): when posting, an author (even an anonymous one) can tick *"Only verified accounts can reply"*. The server then refuses every reply that does not come from a signed-in wallet: no anonymous or pseudonymous answers, even to a reply inside the thread. Useful when rumours spread ("Are exams really moved?") and you want answers only from people who stand behind them. Every thread with replies shows a **"Who's talking"** bar: how many replies come from verified, pseudonymous and anonymous voices, so readers can judge a discussion at a glance.

Posts written in another language are **translated automatically** into the reader's language ("🌐 Translated from Kazakh · Show original"). The **server** translates the public post text and caches it in the database, so the reader's browser never talks to a translation service. With `GOOGLE_TRANSLATE_API_KEY` set it uses Google Cloud Translation (supports Kazakh); without a key it uses the free MyMemory API, which handles English ↔ Russian but not Kazakh. Posts that can't be translated get a "🌐 Translate" button with a Google Translate link, clearly marked "the text will be sent to Google".

The interface is available in **English, Русский and Қазақша** (switch in the top-right corner; the browser language is picked by default).

## 1. Team
- Name: Moserokak (GitHub: Moserokak)
- Role: Everything: idea, backend, frontend, Zcash integration, demo

## 2. Project Description
- **What problem does your project solve?**
  Students want to speak up about campus life (bad wifi, unfair grading, club news, selling books), but they have to choose between *fully anonymous* boards full of spam and impersonation, or *real-name* platforms where saying something unpopular is risky. There is no middle ground where **you decide per post** how much to reveal, and where a "verified" badge actually means something.
- **Who is it for?**
  University students and student clubs (first target: Kazakhstan campuses).
- **How does it work?**
  1. Write a post and pick an identity level for *this* post.
  2. For "Verified Zcash", sign in with ZcashMe: you send a tiny shielded payment and receive a one-time code in an encrypted memo. That proves you control a Zcash wallet, with no email and no password.
  3. Readers see a badge that can't be faked (pseudonyms like "Verified Bob", "✓ Admin" are rejected) and can tip verified authors in ZEC.
  4. **Protected pseudonyms:** the first post under a pseudonym binds it to an Ed25519 key made in the author's browser. After that only posts signed with that key can use the name, and readers see the key's short code (`#ae1dc0c0`) next to it: same code, same author. Each pseudonym has its own key, so the server can't link two pseudonyms of one person by key. The key can be exported to a file and imported on another device.

**Built before the event:** Everything up to commit `64873d3` was prepared on Dec 16–18, 2026, before Build Weekend (allowed by the rules). The commit history shows exactly what was added when.
**Built during the event (Dec 19–20):** verified-only threads (with a sign-in button inside a locked thread and a "stamp" animation when one is opened), the "Who's talking" bar, the README notes on the ZcashMe status, the demo script and the video title slides (`/slides.html`), tips to a zcash.me profile, sealed answers with an offline proof checker, tips in tenge, the trust-boundary table, the judge quickstart, a new dark "liquid glass" design with a CB logo, a sign-in button that explains itself when ZcashMe is not configured, protected pseudonyms (browser keys), private messages in Zcash memos with an address check, and a test that the database holds no personal data.
**Reused code / libraries:** `qrcode-generator` 1.4.4 (MIT) for QR codes, in `public/vendor/`. Fonts Unbounded and Onest (SIL OFL 1.1, licences in `public/fonts/`), from `@fontsource-variable`. All copied from the official npm packages after checking their sha512 checksums, and served by this app, so the page makes no third-party requests. No npm dependencies: Node's built-in `http`, `crypto` and `sqlite` modules.
**AI assistance:** The code was written with the help of Claude (Anthropic) and reviewed, run and tested by me. `public/zcash-utils.js`, the server, the UI and the tests were AI-assisted.

## 3. Zcash Integration
- **How does your project use or contribute to Zcash?**
  - **Sign in with ZcashMe** (`src/oidc.js`): OpenID Connect authorization-code flow with PKCE against `auth.zcash.me`. ZcashMe implements the Applied Zcash *Log in with Zcash* pattern: a shielded login payment, then a one-time code returned in an encrypted memo. We receive the **verified unified address** as the `sub` claim.
  - **ZEC tips** (`public/zcash-utils.js`): ZIP-321 payment URIs with base64url memos (`Tip for Campus Board post #N`) and QR codes.
  - **Private messages** (`public/app.js`, `buildMessageMemo`): the reader's text as a ZIP-302 memo (UTF-8, at most 512 bytes, checked before the QR is drawn) in a shielded ZIP-321 payment to the author; an optional `Reply-to:` line is accepted only if it looks like a shielded address. Built entirely in the browser.
  - **zcash.me directory** (`src/zcashme-directory.js`): `zcash.me/name` → that profile's published unified address and its `address_verified` flag, via the public lookup API. The address is re-validated as shielded before use; lookups are cached for 5 minutes, outages are not cached and fail with a clear error instead of a guessed address.
  - **Sealed answers** (`src/seal.js`): SHA-256 fingerprint of the post → ZIP-302 text memo in a shielded ZIP-321 payment → txid stored (author only, once). *Zcash guarantees* the transaction and its memo are in a mined block and can't change; *the app enforces* who may attach a txid and recomputes the fingerprint from the stored post; *it does not* read the chain itself, so it cannot check that the txid really carries the memo: readers check that in a wallet with the viewing key.
  - **Address validation**: bech32/bech32m checksum validation of Sapling and Unified addresses (mainnet + testnet), base58check for transparent. Tip addresses must be **shielded**.
- **Which Zcash tools, libraries or protocols does it use?**
  ZcashMe OIDC provider (`auth.zcash.me`), zcash.me public directory API, ZIP-321, ZIP-316 Unified Addresses, Sapling addresses, shielded memos.
- **What information remains private?**
  - Tip payments: amount, sender and memo are shielded on-chain. Only the author's wallet sees them. This site never sees or handles funds.
  - Private messages: only the author's wallet can read them. This site never receives them, so it can't store, leak or hand them over.
  - Anonymous posts: nothing links them to an author, IP, or account, even when the author is signed in.
  - Rate-limit keys are `HMAC(secret, IP + day)`, kept in memory only, never written to disk. Reports store `HMAC(secret, session)`.
- **Who can access this information?**
  - Everyone: post text; for verified posts also the ZcashMe name/avatar and unified address (so readers can tip). **All verified posts by one user are linkable**, as the UI warns.
  - The server operator: everything stored in `data/board.db` (see table above). The operator cannot see tip payments.
  - ZcashMe: knows which address signed in and when (see *Trust assumptions*).

**ZcashMe status:** ZcashMe's team told us during the event that they can't register `localhost` as a callback URI, so this project could not get a client ID for a local demo. The OIDC code (`src/oidc.js`) is complete and tested against a mock ZcashMe server (`npm test`); it switches on as soon as the app runs on a real domain with a registered `ZCASHME_CLIENT_ID`. The demo video therefore uses `DEMO_LOGIN=1`, whose posts always carry the **DEMO (not verified)** label, never the verified badge.

**Trust assumptions:**
- *Enforced by Zcash:* privacy of tips; that only the holder of the address's viewing key can read the login code.
- *Trusted to ZcashMe:* that it ran the payment + code check correctly before returning a `sub`. We fetch claims server-to-server from its `userinfo` endpoint with a token we obtained via PKCE, so the browser can't forge them.
- *Trusted to this app's operator:* honest storage, moderation, and not logging IPs at the reverse-proxy level.
- *Third parties:* none for the page itself: scripts, styles and fonts come only from this server (enforced by the Content-Security-Policy). Machine translation is done by the server: only the post text (already public) and the language pair go to the translation provider, never who is reading. The Google Translate fallback is an ordinary link the reader chooses to open. zcash.me lookups are made by the server and send only the profile name. The only automatic exception is ZcashMe profile pictures on verified posts, which the browser loads from the picture's own host, so that host can see a reader's IP address.
- *Known limits:* one wallet can create many unified addresses → one person can have many verified accounts (Sybil). A holder of a user's incoming viewing key could also log in as them (see Applied Zcash *Log in with Zcash*, Limits).

### Trust boundaries (what Zcash guarantees vs. what this app enforces)
| | Who guarantees it |
| --- | --- |
| A tip goes privately to the address in the QR, with an encrypted memo | **Zcash** (shielded payment, ZIP-321/ZIP-302) |
| A private message is readable only by the author's wallet | **Zcash** (encrypted memo). The app only guarantees it never receives the message: it is built in the reader's browser |
| The address in the QR is the author's, not one swapped on the reader's computer | **The reader**, comparing the start and end shown in the dialog with their wallet |
| A sealed post's transaction and memo exist in a mined block and never change | **Zcash** |
| Only the author can seal a post, once; the fingerprint is computed from the stored post | **This app** (server rules, tests) |
| "✅ Verified Zcash" = the author controls that unified address | **ZcashMe** (login payment + one-time code) |
| "tips → zcash.me/name ✓" = that address is the one published on that zcash.me profile, and zcash.me marks it verified | **zcash.me directory** |
| The ₸ amount of a tip | **CoinGecko** rate, fetched by the server. Only sizes the QR: the payment is ZEC, there is no KZT settlement |
| Machine translation of public post text | **Google / MyMemory**, called by the server |
| Anonymous posts store no IP or account; verified-only threads refuse other replies | **This app** (and whoever runs the server) |
| A protected pseudonym is used only with the key that first claimed it (Ed25519 signature over the name, text, thread and time) | **This app** (server checks every signature; the private key never leaves the author's browser) |

**Not proven:** wallet control is not real identity, student status or age; a zcash.me profile on a pseudonymous post shows where tips go, not who wrote it; a seal proves *these exact words existed by that block*, not that they are true. **Simulated in the demo:** the DEMO account (always labelled *DEMO (not verified)*). The app does not read the chain itself: a seal's memo is checked in a wallet that holds the viewing key.

## 4. Installation
- **Prerequisites:** Node.js **22.13 or newer** (uses the built-in `node:sqlite`). A Zcash wallet to test tips (Zashi/Zodl, Zingo, Zkool…).
- **Dependencies:** none (`npm install` is not needed).
- **Installation steps:**
  ```
  git clone https://github.com/Moserokak/zcash-build-weekend.git
  cd zcash-build-weekend
  cp .env.example .env
  ```

## 5. Running the Project
- **Configuration requirements** (`.env`):
  - `ZCASHME_CLIENT_ID`: client ID registered with ZcashMe for redirect URI `http://localhost:3000/callback`. Without it, the "Sign in with ZcashMe" button is disabled.
  - `DEMO_LOGIN=1`: enables a **demo account** so judges can try the verified flow without a ZcashMe client. Demo posts are always labelled **"DEMO (not verified)"**, never with the verified badge.
  - `ADMIN_TOKEN`: moderator token for deleting posts.
  - `GOOGLE_TRANSLATE_API_KEY` (optional): Google Cloud Translation key, needed to translate **Kazakh** posts. Without it, English ↔ Russian still works through MyMemory. `TRANSLATE_PROVIDER=off` disables translation.
  - `SEAL_ADDRESS` (optional): shielded address that receives seal transactions; publish its viewing key so anyone can read the memos. Without it, verified ZcashMe authors seal to their own address and the demo account can't seal. `SEAL_AMOUNT` (default `0.0001`).
  - `RATE_URL` / `ZEC_KZT_FALLBACK` (optional): price source for ₸ tips (default CoinGecko) and a rate to use only if it was never reachable.
  - `ZCASHME_DIRECTORY_URL` (optional): zcash.me directory base URL, default `https://zcash.me`.
  - `SEED_TIP_ADDRESS` (optional): **your own** shielded address, used for tip buttons on demo posts.
- **Commands to run the project:**
  ```
  npm start
  ```
  Open http://localhost:3000
- **Demo content (optional):** `npm run seed` fills an empty board with 13 made-up posts and 14 replies in Kazakh, Russian and English (`npm run seed -- --reset` replaces everything). Demo "verified" authors use the DEMO label, never the verified badge. Tip buttons appear only if you set `SEED_TIP_ADDRESS` to your own address: the app never invents addresses, because ZEC sent to an address nobody owns would be lost.

## 6. Testing
- **Automated tests** (41 server tests: the full OIDC + PKCE sign-in against a mock ZcashMe, all three languages having every phrase, replies, boards, demo content, verified-only threads, the zcash.me lookup, sealed answers, protected pseudonyms, the database upgrade, and a privacy test: no table has a column for IPs, emails, phones or user agents, and after posting, replying and reporting with tell-tale headers none of those values appears anywhere in the database):
  ```
  npm test
  ```
  Address / ZIP-321 tests in the browser: http://localhost:3000/tests.html (20 tests, includes the official ZIP-321 example).
- **Manual test steps:**
  1. Post anonymously → the post shows only "🕶 Anonymous".
  2. Choose Pseudonym, try `Admin` or `Verified Bob` → rejected. Use `night_owl` with a shielded tip address → post shows "💛 Tip"; the tip dialog warns the address is unverified.
  3. Open a tip dialog → scan the QR with a Zcash wallet → the wallet shows the address, amount and memo `Tip for Campus Board post #N`.
  4. With `DEMO_LOGIN=1`: "Use demo account" → post as Verified → badge shows **DEMO (not verified)**.
  5. With `ZCASHME_CLIENT_ID`: "Sign in with ZcashMe" → pay 0.002 ZEC → enter code → post shows **✅ Verified Zcash** with your ZcashMe name.
  6. Report a post from 3 different browsers → it disappears.
  7. Click "💬 Reply" under a post, pick Pseudonym, send → the reply appears under the post with its own badge.
  8. Click the 🛒 Market tab → only market posts are shown; posting while another board is selected in the form jumps to that board.
  9. Switch the interface to РУС → English posts are shown in Russian with "🌐 Переведено с английского · Показать оригинал". Kazakh posts are translated too if `GOOGLE_TRANSLATE_API_KEY` is set; otherwise they get a "🌐 Перевести" button with a Google Translate link.
  10. Click РУС / ҚАЗ in the top-right corner → the whole page, badges and error messages switch language; reload keeps the choice.
  11. Tick "🔒 Only verified accounts can reply" and post anonymously → the post gets a "🔒 Verified replies only" tag. Signed out, the reply form says only verified accounts can reply; signed in (demo account), the reply goes through. Threads with replies show the "Who's talking" bar.
  12. Choose Pseudonym and type `zcash.me/yoshi` as tip address → a green preview "address verified by zcash.me" appears; after publishing, the post shows "💛 tips → zcash.me/yoshi ✓" and the tip dialog says the tips go to that profile. `zcash.me/does-not-exist-123` → "zcash.me profile not found".
  13. Set `SEAL_ADDRESS`, sign in with the demo account, post with ✅, click 🔏 → the dialog shows the fingerprint and a QR with memo `CampusBoard seal #N sha256:…`. Send it from a wallet, paste the txid → "🔏 Sealed on Zcash". Open the tag and change one word in the check box → "❌ fingerprint does not match".
  14. Choose Pseudonym, type `snow_fox`, post → the post shows `snow_fox #xxxxxxxx` and the form says "Protected by the key in this browser". Open the site in another browser (or a private window) and post as `Snow_Fox` → "This pseudonym is protected by its owner". "Export key" saves the key; "Import key" in the other browser lets you post under the name there.
  15. On a post with a tip address click "Message privately", type a message → the QR appears with a byte counter ("Memo: N of 512 bytes"); scan it → the wallet shows the message plus `— via Campus Board, post #N` in the memo. An empty message or a reply address like `abc` gives an error and no QR. The browser's network tab shows no request carrying the message.
- **Expected results:** as described in each step; `npm test` prints `pass 41, fail 0`.

## 7. Project Limitations
- **Incomplete features:** real ZcashMe sign-in needs a client registration on a public domain (ZcashMe can't register `localhost`); locally use `DEMO_LOGIN=1`. The demo account may reply in verified-only threads (labelled DEMO) so the feature can be tried without ZcashMe. No edit/delete of own posts. Replies are one level deep (a reply to a reply goes under the original post). Russian and Kazakh translations were written with AI help and should be checked by native speakers; the tip memo stays in English.
- **Not built:** automatic confirmation of received tips with a viewing key (needs `zcash-devtool`, no Windows build available during the event).
- **Protected pseudonyms:** a key lives in the browser's localStorage; clearing site data without an exported key loses the name. Names used before this feature, and names posted from a browser without Ed25519 support, stay unprotected until someone signs a post with them. A signature is valid for 10 minutes and is bound to the exact text, so it can't be reused for other words, but the same post could be resent in that window (it would be a duplicate).
- **Private messages:** each message costs a tiny payment (0.0001 ZEC plus the network fee) and arrives only if the author reads the wallet behind the tip address. A reader who adds a `Reply-to` address shows it to the author. The app can't confirm a message was sent or read (it does not read the chain). Posts without a tip address have no message button.
- **Known issues:** sessions are in memory, so restarting the server signs everyone out. Rate limiting is per IP, so users behind one NAT (campus wifi) share a limit.
- **Security notes:** prototype, not audited. Never enable `DEMO_LOGIN` in production. Put it behind HTTPS (`BASE_URL=https://…` enables `Secure` cookies).

## 8. Demo
- Link to your video presentation: <Telegram post link>
- Link to your application (if available): Not applicable: runs locally (`npm start`).
