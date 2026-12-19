// Grammar-aware remix engine (no DOM). Rows are {h: "HEADLINE TEXT", g: "N VB PREP …"} (one POS code per word).
// Codes: N NP (noun sg/pl) · VB VD VG (verb base/past/-ing) · ADJ ADV · PREP DET CONJ PRON AUX TO NUM · X other · P punctuation
(function (root) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const WORD = new Set(["N", "NP", "VB", "VD", "VG", "ADJ", "ADV"]);        // swappable content classes
  const NPCH = new Set(["DET", "NUM", "ADJ", "N", "NP"]);                    // allowed inside a noun phrase
  const up = w => w.toUpperCase().replace(/[^A-Z0-9']/g, "");
  const BAD_END = new Set(["PREP", "DET", "CONJ", "TO", "AUX", "ADJ_"]);
  const BAD_START = new Set(["CONJ"]);

  const toks = r => { const w = r.h.split(/\s+/), g = r.g.split(" "); return w.map((x, i) => ({ w: x, g: g[i] })); };
  const text = t => t.map(x => x.w).join(" ");

  function prepare(rows) {
    const heads = rows.filter(r => r.g).map(r => ({ ...r, t: toks(r) }));
    const seen = new Set(heads.map(r => r.h));
    const tri = new Map(), bi = new Map();
    const byTag = {}, chunks = [], wt = {};
    for (const r of heads) {
      const s = ["^", ...r.t.map(x => x.g), "$"];
      const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
      for (let i = 0; i + 1 < s.length; i++) inc(bi, s[i] + " " + s[i + 1]);
      for (let i = 0; i + 2 < s.length; i++) inc(tri, s[i] + " " + s[i + 1] + " " + s[i + 2]);
      r.t.forEach(x => { const k = up(x.w); (wt[k] = wt[k] || {})[x.g] = (wt[k][x.g] || 0) + 1; });
      for (const c of nounPhrases(r.t)) chunks.push({ ...c, src: r });
    }
    // only words the tagger is consistent about may be swapped in (avoids noun/verb mix-ups like RED, COP)
    for (const [k, c] of Object.entries(wt)) {
      const tot = Object.values(c).reduce((a, b) => a + b, 0);
      for (const [g, n] of Object.entries(c)) if (WORD.has(g) && n / tot >= 0.8) (byTag[g] = byTag[g] || []).push(k);
    }
    return { heads, seen, tri, bi, byTag, chunks };
  }

  // maximal noun phrases: (DET|NUM|ADJ|N|NP)+ ending in a noun
  function nounPhrases(t) {
    const out = []; let i = 0;
    while (i < t.length) {
      if (!NPCH.has(t[i].g)) { i++; continue; }
      let j = i; while (j < t.length && NPCH.has(t[j].g)) j++;
      let e = j; while (e > i && !(t[e - 1].g === "N" || t[e - 1].g === "NP")) e--;
      if (e > i) out.push({ from: i, to: e, plural: t[e - 1].g === "NP", words: t.slice(i, e) });
      i = j;
    }
    return out;
  }

  // The grammar filter: every tag trigram (and bigram) must already occur in real headlines.
  const NEG = /^(DON'T|DOESN'T|DIDN'T|CAN'T|WON'T|CANNOT|CAN|WILL|MUST|SHOULD|WOULD|COULD|MAY|MIGHT)$/;
  function valid(P, tk, seed) {
    if (tk.length < 3 || tk.length > 8) return false;
    const s = text(tk);
    if (P.seen.has(s) || (seed && !s.toUpperCase().includes(seed))) return false;
    if (BAD_END.has(tk[tk.length - 1].g) || BAD_START.has(tk[0].g)) return false;
    const g = ["^", ...tk.map(x => x.g), "$"];
    for (let i = 0; i + 2 < g.length; i++) if ((P.tri.get(g[i] + " " + g[i + 1] + " " + g[i + 2]) || 0) < 2) return false;
    for (let i = 0; i + 1 < g.length; i++) if ((P.bi.get(g[i] + " " + g[i + 1]) || 0) < 3) return false;
    let run = 0;
    for (let i = 0; i < tk.length; i++) {
      run = tk[i].g === "N" || tk[i].g === "NP" ? run + 1 : 0;
      if (run > 3) return false;
      if (i && up(tk[i].w) === up(tk[i - 1].w)) return false;
      if (i && /^(IS|ARE|WAS|WERE|BE|BEEN|AM)$/.test(tk[i - 1].w.toUpperCase()) && (tk[i].g === "VB" || tk[i].g === "VD" && tk[i - 1].w.toUpperCase() === "BE")) return false;
      if (i && NEG.test(tk[i - 1].w.toUpperCase()) && tk[i].g !== "VB") return false;   // "DIDN'T FROZEN" -> must be base verb
    }
    return true;
  }
  const seeded = (P, seed) => { const m = seed ? P.heads.filter(r => r.h.toUpperCase().includes(seed)) : []; return m.length ? m : P.heads; };

  // 1) Phrase swap: trade a whole noun phrase for another of the same number (singular/plural).
  function phrase(P, seed) {
    const A = pick(seeded(P, seed)), cs = nounPhrases(A.t);
    if (!cs.length) return null;
    const c = pick(cs), repl = pick(P.chunks.filter(k => k.plural === c.plural && k.src !== A));
    if (!repl) return null;
    const tk = [...A.t.slice(0, c.from), ...repl.words, ...A.t.slice(c.to)];
    return valid(P, tk, seed) ? text(tk) : null;
  }

  // 2) Word swap: replace 1–2 nouns/verbs/adjectives with a word of exactly the same class.
  function word(P, seed) {
    const A = pick(seeded(P, seed)), tk = A.t.map(x => ({ ...x }));
    const slots = tk.map((x, i) => (WORD.has(x.g) ? i : -1)).filter(i => i >= 0);
    if (!slots.length) return null;
    const n = Math.random() < 0.6 ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const i = pick(slots), cand = (P.byTag[tk[i].g] || []).filter(w => up(w) !== up(tk[i].w));
      if (cand.length) tk[i].w = pick(cand);
    }
    return valid(P, tk, seed) ? text(tk) : null;
  }

  // 3) Crossover: front of A + back of B, joined on a shared word that has the same class in both.
  function cross(P, seed) {
    const A = pick(seeded(P, seed)), B = pick(P.heads);
    if (A === B) return null;
    const pairs = [];
    A.t.forEach((a, i) => B.t.forEach((b, j) => { if (up(a.w) && up(a.w) === up(b.w) && a.g === b.g) pairs.push([i, j]); }));
    if (!pairs.length) return null;
    const [i, j] = pick(pairs);
    const tk = [...A.t.slice(0, i + 1), ...B.t.slice(j + 1)];
    return valid(P, tk, seed) ? text(tk) : null;
  }

  // 4) Mash: chain over (word, class) states, so a word keeps its grammatical role.
  function buildChain(P) {
    const next = new Map(), starts = [];
    for (const r of P.heads) r.t.forEach((x, i) => {
      const k = x.w + "|" + x.g;
      if (!next.has(k)) next.set(k, []);
      next.get(k).push(r.t[i + 1] || null);
      if (i === 0) starts.push(x);
    });
    return { next, starts };
  }
  function mash(P, seed, C) {
    const tk = [pick(C.starts)];
    while (tk.length < 12) {
      const last = tk[tk.length - 1], n = pick(C.next.get(last.w + "|" + last.g) || [null]);
      if (!n) break; tk.push(n);
    }
    return valid(P, tk, seed) ? text(tk) : null;
  }

  function generate(rows, { mode = "phrase", n = 5, seed = "" } = {}) {
    seed = seed.trim().toUpperCase();
    const P = prepare(rows);
    if (P.heads.length < 3) return [];
    const C = mode === "mash" ? buildChain(P) : null;
    const f = { phrase, word, cross, mash }[mode] || phrase;
    const out = new Set();
    for (let t = 0; t < n * 400 && out.size < n; t++) { const s = f(P, seed, C); if (s) out.add(s); }
    return [...out];
  }
  const api = { generate };
  if (typeof module !== "undefined") module.exports = api; else root.Remix = api;
})(typeof self !== "undefined" ? self : globalThis);
