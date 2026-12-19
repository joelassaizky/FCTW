// Turns collected votes into site/blocklist.json (headlines + word-pairs the generator should avoid).
// Input: published CSV of the Google Form's response sheet. Env: RATINGS_CSV_URL (or RATINGS_CSV_FILE for local testing).
// Needs columns whose header contains "headline" and "vote" (values up/down).
import { readFileSync, writeFileSync } from "node:fs";

const src = process.env.RATINGS_CSV_FILE
  ? readFileSync(process.env.RATINGS_CSV_FILE, "utf8")
  : process.env.RATINGS_CSV_URL ? await (await fetch(process.env.RATINGS_CSV_URL)).text() : null;
if (!src) { console.log("No RATINGS_CSV_URL set - leaving blocklist.json unchanged"); process.exit(0); }

function parseCsv(t) {                       // minimal RFC4180 parser (quotes, commas, newlines)
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const [head, ...body] = parseCsv(src);
const hi = head.findIndex(h => /headline/i.test(h)), vi = head.findIndex(h => /vote/i.test(h));
if (hi < 0 || vi < 0) { console.error("Could not find headline/vote columns in:", head); process.exit(1); }

const up = w => w.toUpperCase().replace(/[^A-Z0-9']/g, "");
const pairs = h => { const w = h.trim().split(/\s+/).map(up); return w.slice(1).map((x, i) => w[i] + " " + x); };
const corpus = new Set(JSON.parse(readFileSync(new URL("../site/headlines.json", import.meta.url))).rows.flatMap(r => pairs(r.h)));

const byHead = {}, pairUp = {}, pairDown = {};
for (const r of body) {
  const h = (r[hi] || "").trim(), v = /up/i.test(r[vi]) ? 1 : /down/i.test(r[vi]) ? -1 : 0;
  if (!h || !v) continue;
  const b = (byHead[h] ||= { up: 0, down: 0 }); v > 0 ? b.up++ : b.down++;
  for (const p of pairs(h)) if (!corpus.has(p)) { const m = v > 0 ? pairUp : pairDown; m[p] = (m[p] || 0) + 1; }   // junctions that exist only in the remix
}
const headlines = Object.entries(byHead).filter(([, b]) => b.down >= 2 && b.down > 2 * b.up).map(([h]) => h);
const bigrams = Object.keys(pairDown).filter(p => pairDown[p] >= 3 && pairDown[p] > 2 * (pairUp[p] || 0));
writeFileSync(new URL("../site/blocklist.json", import.meta.url), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), votes: body.length, headlines, bigrams }));
console.log(`${body.length} votes -> ${headlines.length} blocked headlines, ${bigrams.length} blocked word pairs`);
