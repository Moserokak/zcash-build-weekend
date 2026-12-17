<!--
  Official Build Weekend README template (buildz.cash FAQ), with hints.
  Copy into README.md at the repo root, replace every <...> and delete these comments.
  If a section does not apply, write "Not applicable" and explain why.
  Never include passwords, private keys, seed phrases, API secrets or personal contacts.
-->

# <Project Name>

> Category: <Payments, Finance & Commerce | Identity, Access & Communication | Records & Verification | Governance & Coordination | Games & Entertainment | Developer Tools & Infrastructure>
> Network: <Zcash testnet (TAZ) | mainnet>

## 1. Team
- Name: <Full name>
- Role: <e.g. Frontend, Zcash integration, demo video>

<!-- Repeat for each member (max 4). -->

## 2. Project Description
- What problem does your project solve?
  <One or two sentences. A concrete situation, e.g. "A campus café in Almaty can't accept ZEC because prices are in KZT.">
- Who is it for?
  <Specific user.>
- How does it work?
  1. <User step 1>
  2. <User step 2>
  3. <Result>

**Built before the event:** <what existed before Dec 19, or "Nothing, started at the event">
**Reused code / libraries:** <list with licenses>
**AI assistance:** <which parts were AI-generated or AI-assisted, and how they were reviewed>

## 3. Zcash Integration
- How does your project use or contribute to Zcash?
  <e.g. Generates ZIP-321 payment URIs with shielded memos; detects payment with a viewing key.>
- Which Zcash tools, libraries or protocols does it use?
  <ZIP-321, Unified/Sapling addresses, memos, viewing keys, zingo-cli, lightwalletd, ...>
- What information remains private, if applicable?
  <e.g. Amount, sender and memo are shielded on-chain.>
- Who can access this information, if applicable?
  <e.g. Only the café owner (viewing key holder). Our server stores order IDs and prices.>

**Trust assumptions:** <Which rules the Zcash network enforces vs. which rules users must trust our app/server for.>

## 4. Installation
- Prerequisites: <e.g. A modern browser; a testnet wallet (Zingo / Zkool); TAZ from https://fauzec.com>
- Dependencies: <list>
- Installation steps:
  ```
  git clone <repo-url>
  cd <repo>
  ```

## 5. Running the Project
- Configuration requirements: <copy `.env.example` to `.env` and fill in ... | none>
- Commands to run the project:
  ```
  <command, or "open index.html in a browser">
  ```

## 6. Testing
- Steps to test the project:
  1. <Step>
  2. <Step>
- Expected results:
  <What the judge should see, including a sample testnet txid if useful.>
- Automated tests: <how to run them, e.g. "open tests.html": all checks green>

## 7. Project Limitations
- Incomplete features: <...>
- Known issues: <...>
- Security notes: <experimental / unaudited parts, testnet only, etc.>

## 8. Demo
- Link to your video presentation: <Telegram post link>
- Link to your application (if available): <URL or "Not applicable: runs locally">
