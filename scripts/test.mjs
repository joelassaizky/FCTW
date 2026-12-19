import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { generate } = createRequire(import.meta.url)("../site/remix.js");
const heads = JSON.parse(readFileSync(new URL("../site/headlines.json", import.meta.url))).headlines;
for (const mode of ["markov", "splice", "frame"]) {
  const r = generate(heads, { mode, n: 4 });
  console.log(`\n[${mode}]`); r.forEach(x => console.log(" -", x));
  if (!r.length) { console.error("FAIL: no output for", mode); process.exit(1); }
}
