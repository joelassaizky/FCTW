// Adds a part-of-speech tag per whitespace token to every row in site/headlines.json (field `g`).
// Run after fetch-airtable.mjs:  node scripts/tag.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { tagText } from "./lib/pos.mjs";

const file = new URL("../site/headlines.json", import.meta.url);
const data = JSON.parse(readFileSync(file, "utf8"));
let bad = 0;
for (const r of data.rows) { const g = tagText(r.h); if (g) r.g = g.join(" "); else { bad++; r.g = null; } }
writeFileSync(file, JSON.stringify(data));
const dist = {}; for (const r of data.rows) (r.g || "").split(" ").forEach(c => c && (dist[c] = (dist[c] || 0) + 1));
console.log(`Tagged ${data.rows.length - bad}/${data.rows.length} headlines`, dist);
