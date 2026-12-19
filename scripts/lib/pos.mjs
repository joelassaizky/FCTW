// Shared part-of-speech tagger (compromise). tagText(str) -> one coarse code per whitespace token, or null if they cannot be aligned.
// Codes: N NP VB VZ VD VG ADJ ADV PREP DET CONJ PRON AUX TO NUM X P
import nlp from "compromise";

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


export function tagText(raw) {
  const text = raw.toLowerCase();
  const terms = nlp(text).json().flatMap(s => s.terms);
  let pos = 0; const spans = [];
  for (const t of terms) {
    const at = text.indexOf(t.text || "\u0000", pos);
    if (t.text && at >= 0) { spans.push({ from: at, to: at + t.text.length, tags: t.tags }); pos = at + t.text.length; }
  }
  const toks = []; const re = /\S+/g; let m;
  while ((m = re.exec(text))) toks.push({ w: m[0], from: m.index, to: m.index + m[0].length });
  const g = toks.map(k => {
    const sp = spans.find(s => s.from < k.to && s.to > k.from && /[a-z0-9]/.test(text.slice(Math.max(s.from, k.from), Math.min(s.to, k.to))));
    return code(k.w, sp ? sp.tags : []);
  });
  return g.length === raw.split(/\s+/).filter(Boolean).length ? g : null;
}
