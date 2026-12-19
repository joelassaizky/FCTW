import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { generate } = createRequire(import.meta.url)("../site/remix.js");
const heads = JSON.parse(readFileSync(new URL("../site/headlines.json", import.meta.url))).rows.map(r => r.h);
for (const mode of ["crossover", "swap", "markov"]) {
  const r = generate(heads, { mode, n: 6 });
  console.log(`\n[${mode}]`); r.forEach(x => console.log(" -", x));
  if (r.length < 6) { console.error("FAIL: too few results for", mode); process.exit(1); }
}
const s = generate(heads, { mode: "crossover", n: 3, seed: "police" });
console.log("\n[seed police]", s); if (!s.every(x => x.includes("POLICE"))) process.exit(1);
