// Adds a part-of-speech tag per whitespace token to every row in site/headlines.json (field `g`).
// Run after fetch-airtable.mjs:  node scripts/tag.mjs
import { readFileSync, writeFileSync } from "node:fs";
import nlp from "compromise";

const file = new URL("../site/headlines.json", import.meta.url);
const data = JSON.parse(readFileSync(file, "utf8"));

// compromise tag-set -> coarse code
function code(word, tags) {
  const has = (...t) => t.some(x => tags.includes(x));
  if (!/[a-z0-9]/i.test(word)) return "P";
  if (/'s$/i.test(word) || has("Possessive")) return "X";
  if (word.toLowerCase() === "to") return "TO";
  if (has("Pronoun")) return "PRON";
  if (has("Determiner")) return "DET";
  if (has("Preposition")) return "PREP";
  if (has("Conjunction")) return "CONJ";
  if (has("Copula", "Auxiliary", "Modal")) return "AUX";
  if (has("Value", "Cardinal", "Ordinal", "NumericValue")) return "NUM";
  if (has("Gerund")) return "VG";
  if (has("PastTense", "Participle")) return "VD";
  if (has("Verb")) return has("PresentTense") && !has("Infinitive") && /[^s]s$/i.test(word) ? "VZ" : "VB";
  if (has("Adjective")) return "ADJ";
  if (has("Adverb")) return "ADV";
  if (has("Plural")) return "NP";
  if (has("Noun")) return "N";
  return "X";
}

let bad = 0;
for (const r of data.rows) {
  const text = r.h.toLowerCase();
  const terms = nlp(text).json().flatMap(s => s.terms);
  // character span of each term inside the original string
  let pos = 0; const spans = [];
  for (const t of terms) {
    const full = t.pre + t.text + t.post;
    const at = text.indexOf(t.text || "\u0000", pos);
    if (t.text && at >= 0) { spans.push({ from: at, to: at + t.text.length, tags: t.tags }); pos = at + t.text.length; }
    else if (!t.text && spans.length) { /* contraction tail: merged into previous term */ }
  }
  const toks = []; const re = /\S+/g; let m;
  while ((m = re.exec(text))) toks.push({ w: m[0], from: m.index, to: m.index + m[0].length });
  const g = toks.map(k => {
    const sp = spans.find(s => s.from < k.to && s.to > k.from && /[a-z0-9]/.test(text.slice(Math.max(s.from, k.from), Math.min(s.to, k.to))));
    return code(k.w, sp ? sp.tags : []);
  });
  if (g.length !== r.h.split(/\s+/).length) { bad++; r.g = null; } else r.g = g.join(" ");
}
writeFileSync(file, JSON.stringify(data));
const dist = {}; for (const r of data.rows) (r.g || "").split(" ").forEach(c => c && (dist[c] = (dist[c] || 0) + 1));
console.log(`Tagged ${data.rows.length - bad}/${data.rows.length} headlines`, dist);
