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
process.exit(fail ? 1 : 0);
