import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { generate, DIALS } = createRequire(import.meta.url)("../site/remix.js");
const rows = JSON.parse(readFileSync(new URL("../site/headlines.json", import.meta.url))).rows;
const T = r => r.map(x => x.text);
let fail = false; const check = (ok, msg) => { if (!ok) { console.error("FAIL:", msg); fail = true; } };

for (const mode of ["phrase", "word", "cross", "mash"]) {
  const r = generate(rows, { mode, n: 8 });
  console.log(`\n[${mode}] ${r.length}/8`); T(r).forEach(x => console.log(" -", x));
  check(r.length >= 5, "too few results for " + mode);
  // lineage: parts re-join to the text, and every source index is valid
  for (const x of r) {
    check(x.parts.map(p => p.w).join(" ") === x.text, "parts != text: " + x.text);
    check(x.parts.every(p => p.s >= 0 && p.s < x.sources.length) && x.sources.length > 0, "bad lineage: " + x.text);
    check(x.sources.every(s => rows.some(o => o.h === s.h)), "source not a real headline: " + x.text);
  }
}
const s = T(generate(rows, { mode: "phrase", n: 3, seed: "police" }));
console.log("\n[seed police]", s); check(s.length && s.every(x => x.includes("POLICE")), "seed ignored");

// small filtered pools must still work (grammar stats come from the whole archive)
for (const [pub, y] of [["DAILY SUN", 2012], ["THE STAR", 2013], ["SOWETAN", 2014]]) {
  const pool = rows.filter(r => r.p === pub && r.y === y);
  for (const mode of ["phrase", "word", "cross", "mash"]) {
    const r = generate(pool, { mode, n: 5, stats: rows });
    console.log(`[pool ${pub} ${y} (${pool.length}) ${mode}] ${r.length}/5`);
    check(pool.length < 20 ? (mode === "cross" || mode === "mash" || r.length >= 1) : r.length >= 3, `small pool ${pub} ${y} ${mode}`);   // tiny pools: only phrase/word swaps are guaranteed
    check(r.every(x => x.sources.every(so => pool.some(o => o.h === so.h))), "sources must come from the filtered pool");
  }
}

// philosophy voices: single author per result, never a copy of an original saying, always some philosophy source
const ph = JSON.parse(readFileSync(new URL("../site/philosophy.json", import.meta.url))).rows;
const flat = x => " " + x.toUpperCase().replace(/[^A-Z0-9' -]+/g, " ").replace(/\s+/g, " ").trim() + " ";
const fulls = [...new Set(ph.map(r => flat(r.meta.full)))];
for (const a of ["Plato", "Nietzsche", "Bataille", "Land", null]) {
  const r = generate(rows, { mode: "philosophy", n: 8, philo: a ? ph.filter(x => x.meta.a === a) : ph, stats: rows });
  console.log(`[philosophy ${a || "any"}] ${r.length}/8`, T(r).slice(0, 3));
  check(r.length >= 5, "philosophy yield " + a);
  for (const x of r) {
    const authors = new Set(x.sources.filter(s => s.meta).map(s => s.meta.a));
    check(authors.size === 1 && (!a || authors.has(a)), `one voice per result (${a}): ${x.text} -> ${[...authors]}`);
    check(!fulls.some(f => f.includes(flat(x.text))), "copied an original saying: " + x.text);
  }
}

// avoid list
const base = T(generate(rows, { mode: "mash", n: 5 }));
check(!T(generate(rows, { mode: "mash", n: 30, avoid: { headlines: new Set(base), bigrams: new Set() } })).some(x => base.includes(x)), "avoid.headlines ignored");

// dials: share of sources carrying the dial's tags must move with the slider
for (const dial of Object.keys(DIALS)) {
  const share = v => { let tot = 0, hit = 0; for (let i = 0; i < 10; i++) for (const r of generate(rows, { mode: "word", n: 15, dials: { [dial]: v } })) for (const so of r.sources) { tot++; if (so.fl[dial]) hit++; } return hit / tot; };
  const lo = share(0), mid = share(50), hi = share(100);
  console.log(`[dial ${dial}] share of tagged sources  0:${lo.toFixed(2)}  50:${mid.toFixed(2)}  100:${hi.toFixed(2)}`);
  check(hi - lo > 0.2 && lo <= mid + 0.04 && mid <= hi + 0.04, `dial ${dial} does not bias results`);
}

// mad-lib: custom subject appears, singular/plural agree with the verb
for (const [text, plural] of [["my boss", false], ["the neighbours", true]]) {
  const r = generate(rows, { n: 6, custom: { text, plural } });
  console.log(`\n[madlib ${text}]`); T(r).forEach(x => console.log(" -", x));
  check(r.length >= 4 && r.every(x => x.text.includes(text.toUpperCase()) && x.parts.some(p => p.s === -1)), "madlib missing custom text");
}

// agreement audit (NP+3sg verb / N+base verb that aren't in the source corpus)
const src = new Set(rows.flatMap(r => { const w = r.h.split(" "); return w.slice(1).map((x, i) => w[i] + " " + x); }));
const gm = new Map(); rows.forEach(r => { const w = r.h.split(" "), g = r.g.split(" "); w.forEach((x, i) => gm.set(x, (gm.get(x) || new Set()).add(g[i]))); });
const only = (w, t) => { const q = gm.get(w); return q && q.size === 1 && q.has(t); };
let bad = 0, tot = 0;
for (const mode of ["phrase", "word", "cross", "mash"]) for (const h of T(generate(rows, { mode, n: 60 }))) {
  const w = h.split(" "); tot++;
  for (let i = 1; i < w.length; i++) { if (src.has(w[i - 1] + " " + w[i])) continue;
    if ((only(w[i - 1], "NP") && only(w[i], "VZ")) || (only(w[i - 1], "N") && only(w[i], "VB"))) { bad++; console.log("  agreement miss:", h); } }
}
console.log(`\nagreement misses: ${bad} in ${tot}`); check(!bad, "agreement misses");
process.exit(fail ? 1 : 0);
