<div align="center">
  <img src="docs/assets/wordmark.svg" alt="WaniKani Beyond" width="466">
  <p><em>WaniKani-style lessons and reviews for the words you mine with Yomitan into Anki.</em></p>
  <p>
    <img alt="Node 24" src="https://img.shields.io/badge/Node-24-5FA04E?logo=nodedotjs&logoColor=white">
    <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
    <img alt="Anki: read-only" src="https://img.shields.io/badge/Anki-read--only-9233e8">
  </p>
  <p>
    <a href="#setup">Setup</a> · <a href="#usage">Usage</a> · <a href="#anki-is-only-the-store">Anki</a> · <a href="#kanji-items">Kanji items</a>
  </p>
</div>

## Setup

Anki needs the AnkiConnect add-on and a deck named Yomitan.

```bash
pnpm install
pnpm test

# Optional: WaniKani mnemonics in item info (read-only personal access token)
echo '<token>' > data/wanikani.token

# Optional: word frequencies, so lessons start with the most useful words
pnpm fetch-frequency
```

## Usage

```bash
# Every day: build and serve on http://localhost:4717
pnpm start

# At login (Hyprland runs this): build, then serve with nvm's node
scripts/serve.sh

# Write mnemonic stories for the next 100 items without one, same as the dashboard button (uses your claude login)
pnpm stories

# While changing code: server with watch plus Vite dev server
pnpm dev

# Before committing
pnpm typecheck && pnpm test

# Use another deck or port
YOMI_SRS_DECK=Mining PORT=4800 pnpm start
```

## Anki is only the store

The app reads the deck through AnkiConnect and never writes to it. SRS progress lives in data/yomi-srs.db, keyed by Anki note id. Editing a note in Anki keeps its progress. A note deleted from Anki is hidden, not forgotten. Sync runs on startup and each time the dashboard opens. Without Anki running, the app works from its last sync.

## Kanji items

Only kanji that WaniKani doesn't teach get an item of their own. Words that use one stay locked until it reaches Guru. Which kanji WaniKani teaches comes from `data/kanji.json`; refresh it with `pnpm fetch-kanji`.

## Lesson order

Lessons go from common to rare words, ranked by [JPDB's frequency list](https://github.com/Kuuuube/yomitan-dictionaries). Kanji that unlock only one of your words come last; they move up once you mine a second word that uses them. The limits are in `shared/usefulness.ts`.

## Stories

The dashboard shows how many lessons are left before one without a story, and its button writes more. Nothing is written unless you ask. The button and `pnpm stories` send each item, its meanings, readings and example sentence to Claude and save the mnemonics that come back. A story that doesn't spell the item's reading is thrown away. The instructions for Claude are in `server/stories.ts`.

## Backups

The rclone backup job runs `scripts/snapshot.sh` every hour. It writes a consistent copy of the database to backup/, plus one dated copy per day for 14 days. The WaniKani cache is left out and downloads again on its own. To restore, stop the server and copy a snapshot over data/yomi-srs.db. Then delete the -wal and -shm files next to it and start the server.

## More

| Topic | Where |
|---|---|
| SRS intervals and penalty | `shared/srs.ts` |
| Answer checking and typo tolerance | `shared/answer.ts` |
| Glossary parsing (Jitendex) | `server/glossary.ts` |
| Kanji data | [davidluzgouveia/kanji-data](https://github.com/davidluzgouveia/kanji-data), from KANJIDIC2 (CC BY-SA 4.0) |
