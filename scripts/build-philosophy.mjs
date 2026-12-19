// data/sayings.json  ->  site/philosophy.json
// Splits each saying into headline-sized clauses (2-14 words), upper-cases them and tags parts of speech.
import { readFileSync, writeFileSync } from "node:fs";
import { tagText } from "./lib/pos.mjs";

const src = JSON.parse(readFileSync(new URL("../data/sayings.json", import.meta.url), "utf8"));
const clean = s => s.replace(/[^A-Za-z0-9'\- ]+/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
const rows = [], seen = new Set();
src.entries.forEach((e, id) => {
  const frags = [e.text, ...e.text.split(/(?<=[.?!])\s+/).flatMap(s => s.split(/\s*[,;:\u2014\u2013]\s*|\s+-\s+/))];
  for (const f of frags) {
    const h = clean(f), n = h.split(" ").length;
    if (n < 2 || n > 14 || seen.has(h + "|" + id)) continue;
    seen.add(h + "|" + id);
    const g = tagText(h);
    if (!g) continue;
    rows.push({ h, g: g.join(" "), t: [e.a], p: e.a.toUpperCase(), y: null, meta: { id, a: e.a, work: e.work, kind: e.kind, full: e.text } });
  }
});
writeFileSync(new URL("../site/philosophy.json", import.meta.url), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), note: src.note, rows }));
const by = {}; rows.forEach(r => (by[r.meta.a] = (by[r.meta.a] || 0) + 1));
console.log(`${src.entries.length} sayings -> ${rows.length} fragments`, by);
