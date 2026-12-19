import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { generate } = createRequire(import.meta.url)("../site/remix.js");
const rows = JSON.parse(readFileSync(new URL("../site/headlines.json", import.meta.url))).rows;
let fail = false;
for (const mode of ["phrase", "word", "cross", "mash"]) {
  const r = generate(rows, { mode, n: 8 });
  console.log(`\n[${mode}] ${r.length}/8`); r.forEach(x => console.log(" -", x));
  if (r.length < 5) { console.error("FAIL: too few results for", mode); fail = true; }
}
const s = generate(rows, { mode: "phrase", n: 3, seed: "police" });
console.log("\n[seed police]", s); if (!s.length || !s.every(x => x.includes("POLICE"))) fail = true;

// same-topic check: every donor word/phrase should come from a headline sharing a topic tag -> compare yield & report
for (const topic of [true, false]) { const r = generate(rows, { mode: "word", n: 8, topic }); console.log(`\n[word topic=${topic}] ${r.length}/8`); r.forEach(x => console.log(" -", x)); }
// avoid list
const base = generate(rows, { mode: "mash", n: 5 });
const out = generate(rows, { mode: "mash", n: 30, avoid: { headlines: new Set(base), bigrams: new Set() } });
if (out.some(x => base.includes(x))) { console.error("FAIL: avoid.headlines ignored"); fail = true; }

// agreement audit: count plural-noun+3sg-verb / singular-noun+base-verb pairs that are NOT in the source corpus
const src = new Set(rows.flatMap(r => { const w = r.h.split(" "); return w.slice(1).map((x, i) => w[i] + " " + x); }));
const tagOf = new Map(); rows.forEach(r => { const w = r.h.split(" "), g = r.g.split(" "); w.forEach((x, i) => tagOf.set(x + "|" + i, g[i])); });
const gm = new Map(); rows.forEach(r => { const w = r.h.split(" "), g = r.g.split(" "); w.forEach((x, i) => { gm.set(x, (gm.get(x) || new Set()).add(g[i])); }); });
let bad = 0, tot = 0;
for (const mode of ["phrase", "word", "cross", "mash"]) for (const h of generate(rows, { mode, n: 60 })) {
  const w = h.split(" "); tot++;
  for (let i = 1; i < w.length; i++) {
    if (src.has(w[i - 1] + " " + w[i])) continue;
    const a = gm.get(w[i - 1]) || new Set(), b = gm.get(w[i]) || new Set();
    if ((a.size === 1 && a.has("NP") && b.size === 1 && b.has("VZ")) || (a.size === 1 && a.has("N") && b.size === 1 && b.has("VB"))) { bad++; console.log("  agreement miss:", h); }
  }
}
console.log(`\nagreement misses: ${bad} in ${tot} results`);
process.exit(fail || bad ? 1 : 0);
