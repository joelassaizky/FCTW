// Pulls every headline from Airtable into site/headlines.json.
// Env: AIRTABLE_TOKEN (PAT with data.records:read), optional AIRTABLE_FIELD (column name; auto-detected otherwise).
import { writeFileSync } from "node:fs";

const BASE = process.env.AIRTABLE_BASE || "appnCexRrE1RlE9Vy";
const TABLE = process.env.AIRTABLE_TABLE || "tbldoBL0I9COecngE";
const VIEW = process.env.AIRTABLE_VIEW || ""; // optional view id/name
const token = process.env.AIRTABLE_TOKEN;
if (!token) { console.error("AIRTABLE_TOKEN is not set"); process.exit(1); }

const records = [];
let offset;
do {
  const url = new URL(`https://api.airtable.com/v0/${BASE}/${TABLE}`);
  url.searchParams.set("pageSize", "100");
  if (VIEW) url.searchParams.set("view", VIEW);
  if (offset) url.searchParams.set("offset", offset);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) { console.error(res.status, await res.text()); process.exit(1); }
  const json = await res.json();
  records.push(...json.records);
  offset = json.offset;
} while (offset);

// Pick the headline column: explicit, else a field named like "headline"/"title", else the most common string field.
const counts = {};
for (const r of records) for (const [k, v] of Object.entries(r.fields)) if (typeof v === "string") counts[k] = (counts[k] || 0) + 1;
const names = Object.keys(counts);
const field = process.env.AIRTABLE_FIELD || (counts["HEADLINE"] ? "HEADLINE" : null)
  || names.find(n => /headline/i.test(n)) || names.find(n => /title/i.test(n))
  || names.sort((a, b) => counts[b] - counts[a])[0];
if (!field) { console.error("No text field found. Fields seen:", names); process.exit(1); }

const seen = new Set(), rows = [];
for (const r of records) {
  const h = (r.fields[field] || "").trim();
  if (!h || seen.has(h)) continue;
  seen.add(h);
  const f = r.fields, pub = f["PUBLICATION"];
  rows.push({ h, y: f["DATE PUBLISHED"] ? +String(f["DATE PUBLISHED"]).slice(0, 4) : null,
    p: typeof pub === "string" ? pub : null, t: [].concat(f["TAGS"] || []).sort() });
}
writeFileSync(new URL("../site/headlines.json", import.meta.url),
  JSON.stringify({ updated: new Date().toISOString().slice(0, 10), count: rows.length, rows }));
console.log(`Wrote ${rows.length} headlines from field "${field}"`);
