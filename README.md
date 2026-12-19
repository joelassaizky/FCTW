# Headline Remix

Static (GitHub Pages–compatible) headline generator. It remixes every headline in an Airtable table, entirely in the browser.

- **Modes (grammar-aware):** Phrase swap, Word swap, Crossover, Mash. `scripts/tag.mjs` tags each word with its part of speech (via `compromise`) at build time; `site/remix.js` only combines words/phrases of the same type and rejects any result whose tag patterns never occur in real headlines.
- **Data:** `site/headlines.json`, refreshed daily from Airtable by a GitHub Action (`scripts/fetch-airtable.mjs`)
- **Dynamic without a server:** the page generates fresh results on each click; data refreshes via the scheduled build.

## Setup
1. Create an Airtable personal access token (scope `data.records:read`, access to the base).
2. Repo → Settings → Secrets → `AIRTABLE_TOKEN`. Optional variable `AIRTABLE_FIELD` = headline column name.
3. Settings → Pages → Source: GitHub Actions.

## Local
`npm i` · `npm run tag` (after any fetch) · `npm test` · `npm run serve` (http://localhost:8000) · `AIRTABLE_TOKEN=… npm run fetch`

## Fonts
`site/fonts/Anton-Regular.ttf` – Anton, © The Anton Project Authors, SIL Open Font License 1.1.
