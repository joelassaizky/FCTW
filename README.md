# The Daily Chicken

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

## Same-topic swaps
Phrase swap, Word swap, Crossover and Mash prefer donors that share a topic tag with the headline being remixed (the very common "style" tags like Pun/Humour are ignored). Untick **Stay on topic** for fully random swaps.

## Collecting ratings (👍/👎)
Votes are always saved on the visitor's device and used immediately to avoid remixes/word-pairs they disliked. To learn from **everyone**:
1. Create a Google Form with four short-answer questions: *Headline, Vote, Mode, Topic*. Link it to a Google Sheet.
2. Form ⋮ menu → **Get pre-filled link**, fill each field with any text, click Get link, and read the `entry.NNNN` ids from the URL.
3. Edit `site/config.js`: `formUrl` = the form's `.../formResponse` URL, and `fields` = the four `entry.NNNN` ids.
4. In the Sheet: File → Share → **Publish to web** → the response sheet as **CSV**; copy the link.
5. Repo → Settings → Secrets and variables → Actions → **Variables** → `RATINGS_CSV_URL` = that link.

The daily build runs `scripts/build-blocklist.mjs`, which blocks headlines that get repeated 👎 and word-junctions that only exist because of a remix and keep getting 👎. Run it locally with `RATINGS_CSV_URL=… npm run blocklist`.

## Remix lineage, style dials, mad-libs
- **🔍 Sources** on every poster shows the headline colour-coded by which real headline each word came from, with paper and year. (Each token carries a reference to its source row; `generate()` returns `{text, parts, sources}`.)
- **Style dials** (Tame↔Shocking, Straight↔Punny, Generic↔Local flavour) bias results by the share of source headlines carrying the dial's tags (see `DIALS` in `site/remix.js`). 50 = neutral.
- **Make it about…** puts your own subject into the subject slot (or after a preposition) of a real headline's grammar; pick "one thing"/"several" so the verb agrees.

## Archive explorer
`site/archive.html` — search and filter every source headline (paper / year / tag / text), with live charts (per year, per paper, top tags, top words; click any bar to filter) and a "Remix these →" button that opens the generator with the same paper/year/tag filters (`index.html?pub=…&year=…&tag=…`). Filter state is kept in the URL so views can be shared.
The remixer learns its grammar statistics from the whole archive, so filtering to a small pool (e.g. one paper + one year) still produces well-formed results.

## Philosophy mode
Remix style **Philosophy** produces headlines in the voice of Plato, Nietzsche, Bataille or Land (pick a *Voice*, or "Any thinker" – each result speaks in one voice only).
- `data/sayings.json` – the hand-written sayings database (100+ entries; edit/extend it). Each entry has `kind`:
  - `quote` – short extract after a public-domain translation (Plato: Jowett; Nietzsche: Common, Zimmern, Ludovici)
  - `paraphrase` – the idea in plain words, *not* a verbatim quote
  - `pastiche` – **original line written in the manner of** the author (used for Bataille and Land, whose work is in copyright). Never present these as quotations.
- `node scripts/build-philosophy.mjs` splits sayings into clauses, tags parts of speech, and writes `site/philosophy.json` (also run by the Action).
- Generation: either an *aphorism* chained from that thinker's own clauses, or a real headline's grammar with its content words replaced by the thinker's vocabulary of the same part of speech. Results that are (part of) an original saying are rejected. 🔍 Sources shows the saying each word came from.
