// Grammar-aware remix engine (no DOM). Rows are {h: "HEADLINE TEXT", g: "N VB PREP …"} (one POS code per word).
// Codes: N NP (noun sg/pl) · VB VZ VD VG (verb base/3rd-person-singular/past/-ing) · ADJ ADV · PREP DET CONJ PRON AUX TO NUM · X other · P punctuation
(function (root) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const WORD = new Set(["N", "NP", "VB", "VZ", "VD", "VG", "ADJ", "ADV"]);        // swappable content classes
  const NPCH = new Set(["DET", "NUM", "ADJ", "N", "NP"]);                    // allowed inside a noun phrase
  const up = w => w.toUpperCase().replace(/[^A-Z0-9']/g, "");
  const BAD_END = new Set(["PREP", "DET", "CONJ", "TO", "AUX", "ADJ_"]);
  const BAD_START = new Set(["CONJ"]);

  const toks = r => { const w = r.h.split(/\s+/), g = r.g.split(" "); return w.map((x, i) => ({ w: x, g: g[i] })); };
  const text = t => t.map(x => x.w).join(" ");

  function prepare(rows) {
    const heads = rows.filter(r => r.g).map(r => ({ ...r, topics: r.t || [], t: toks(r) }));
    const seen = new Set(heads.map(r => r.h));
    const tri = new Map(), bi = new Map();
    const byTag = {}, chunks = [], wt = {}, pairs = new Set();
    // topic tags: skip very common "style" tags (Pun, Humour…) so a shared tag really means a shared subject
    const tc = {}; heads.forEach(r => r.topics.forEach(x => (tc[x] = (tc[x] || 0) + 1)));
    heads.forEach(r => (r.tp = r.topics.filter(x => tc[x] <= 0.15 * heads.length)));
    for (const r of heads) {
      const s = ["^", ...r.t.map(x => x.g), "$"];
      const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
      for (let i = 0; i + 1 < s.length; i++) inc(bi, s[i] + " " + s[i + 1]);
      for (let i = 0; i + 2 < s.length; i++) inc(tri, s[i] + " " + s[i + 1] + " " + s[i + 2]);
      r.t.forEach(x => { const k = up(x.w); (wt[k] = wt[k] || {})[x.g] = (wt[k][x.g] || 0) + 1; });
      for (let i = 1; i < r.t.length; i++) pairs.add(up(r.t[i - 1].w) + " " + up(r.t[i].w));
      for (const c of nounPhrases(r.t)) chunks.push({ ...c, src: r });
    }
    // only words the tagger is consistent about may be swapped in (avoids noun/verb mix-ups like RED, COP)
    const solid = (w, g) => { const c = wt[up(w)], tot = Object.values(c).reduce((a, b) => a + b, 0); return c[g] / tot >= 0.8; };
    for (const r of heads) for (const x of r.t) if (WORD.has(x.g) && solid(x.w, x.g)) (byTag[x.g] = byTag[x.g] || []).push({ w: x.w, src: r });
    return { heads, seen, tri, bi, byTag, chunks, pairs, chains: {} };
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
  // Subject–verb agreement, checked only at word pairs that never occur in the real headlines.
  const SG_AUX = /^(IS|WAS|HAS|DOESN'T|DOESNT)$/, PL_AUX = /^(ARE|WERE|HAVE|DON'T|DONT)$/;
  const SG_PRON = /^(HE|SHE|IT|WHO|THAT|THIS|EVERYONE|NOBODY|SOMEONE|HE'S|SHE'S|IT'S)$/, PL_PRON = /^(I|YOU|WE|THEY|THESE|THOSE)$/;
  function disagrees(a, b) {
    const w = b.w.toUpperCase(), sgVerb = b.g === "VZ" || SG_AUX.test(w), plVerb = b.g === "VB" || PL_AUX.test(w);
    if (a.g === "NP") return sgVerb;
    if (a.g === "N") return plVerb;
    if (a.g === "PRON") { const p = a.w.toUpperCase(); return SG_PRON.test(p) ? plVerb : PL_PRON.test(p) ? sgVerb : false; }
    return false;
  }
  const NEG = /^(DON'T|DOESN'T|DIDN'T|CAN'T|WON'T|CANNOT|CAN|WILL|MUST|SHOULD|WOULD|COULD|MAY|MIGHT)$/;
  function valid(P, tk, seed) {
    if (tk.length < 3 || tk.length > 8) return false;
    const s = text(tk);
    if (P.seen.has(s) || (seed && !s.toUpperCase().includes(seed))) return false;
    if (P.avoid) {
      if (P.avoid.headlines.has(s)) return false;
      for (let i = 1; i < tk.length; i++) if (P.avoid.bigrams.has(up(tk[i - 1].w) + " " + up(tk[i].w))) return false;
    }
    if (BAD_END.has(tk[tk.length - 1].g) || BAD_START.has(tk[0].g)) return false;
    const g = ["^", ...tk.map(x => x.g), "$"];
    for (let i = 0; i + 2 < g.length; i++) if ((P.tri.get(g[i] + " " + g[i + 1] + " " + g[i + 2]) || 0) < 2) return false;
    for (let i = 0; i + 1 < g.length; i++) if ((P.bi.get(g[i] + " " + g[i + 1]) || 0) < 3) return false;
    let run = 0;
    for (let i = 0; i < tk.length; i++) {
      run = tk[i].g === "N" || tk[i].g === "NP" ? run + 1 : 0;
      if (run > 3) return false;
      if (i && up(tk[i].w) === up(tk[i - 1].w)) return false;
      if (WORD.has(tk[i].g) && tk.findIndex(x => up(x.w) === up(tk[i].w)) < i) return false;   // no repeated content words (stops loops)
      if (i && /^(IS|ARE|WAS|WERE|BE|BEEN|AM)$/.test(tk[i - 1].w.toUpperCase()) && (tk[i].g === "VB" || tk[i].g === "VZ" || tk[i].g === "VD" && tk[i - 1].w.toUpperCase() === "BE")) return false;
      if (i && !P.pairs.has(up(tk[i - 1].w) + " " + up(tk[i].w)) && disagrees(tk[i - 1], tk[i])) return false;
      if (i && NEG.test(tk[i - 1].w.toUpperCase()) && tk[i].g !== "VB") return false;   // "DIDN'T FROZEN" -> must be base verb
    }
    return true;
  }
  const share = (A, B) => !A.tp.length || A.tp.some(x => B.tp.includes(x));   // same-topic test (A with no topic: anything goes)
  const seeded = (P, seed) => { const m = seed ? P.heads.filter(r => r.h.toUpperCase().includes(seed)) : []; return m.length ? m : P.heads; };

  // 1) Phrase swap: trade a whole noun phrase for another of the same number (singular/plural).
  function phrase(P, seed) {
    const A = pick(seeded(P, seed)), cs = nounPhrases(A.t);
    if (!cs.length) return null;
    const c = pick(cs), repl = pick(P.chunks.filter(k => k.plural === c.plural && k.src !== A && (!P.topic || share(A, k.src))));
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
      const i = pick(slots), cand = (P.byTag[tk[i].g] || []).filter(x => up(x.w) !== up(tk[i].w) && x.src !== A && (!P.topic || share(A, x.src)));
      if (cand.length) tk[i].w = pick(cand).w;
    }
    return valid(P, tk, seed) ? text(tk) : null;
  }

  // 3) Crossover: front of A + back of B, joined on a shared word that has the same class in both.
  function cross(P, seed) {
    const A = pick(seeded(P, seed)), B = pick(P.topic ? P.heads.filter(h => share(A, h)) : P.heads);
    if (A === B) return null;
    const pairs = [];
    A.t.forEach((a, i) => B.t.forEach((b, j) => { if (up(a.w) && up(a.w) === up(b.w) && a.g === b.g) pairs.push([i, j]); }));
    if (!pairs.length) return null;
    const [i, j] = pick(pairs);
    const tk = [...A.t.slice(0, i + 1), ...B.t.slice(j + 1)];
    return valid(P, tk, seed) ? text(tk) : null;
  }

  // 4) Mash: chain over (word, class) states, so a word keeps its grammatical role.
  function buildChain(heads) {
    const next = new Map(), starts = [];
    for (const r of heads) r.t.forEach((x, i) => {
      const k = x.w + "|" + x.g;
      if (!next.has(k)) next.set(k, []);
      next.get(k).push(r.t[i + 1] || null);
      if (i === 0) starts.push(x);
    });
    return { next, starts };
  }
  function chainFor(P) {
    let key = "*", heads = P.heads;
    if (P.topic) {                                  // chain built from one random topic's headlines
      const ts = [...new Set(P.heads.flatMap(h => h.tp))].filter(t => P.heads.filter(h => h.tp.includes(t)).length >= 8);
      if (ts.length) { key = pick(ts); heads = P.heads.filter(h => h.tp.includes(key)); }
    }
    return P.chains[key] || (P.chains[key] = buildChain(heads));
  }
  function mash(P, seed) {
    const C = chainFor(P), tk = [pick(C.starts)];
    while (tk.length < 12) {
      const last = tk[tk.length - 1], n = pick(C.next.get(last.w + "|" + last.g) || [null]);
      if (!n) break; tk.push(n);
    }
    return valid(P, tk, seed) ? text(tk) : null;
  }

  function generate(rows, { mode = "phrase", n = 5, seed = "", topic = true, avoid = null } = {}) {
    seed = seed.trim().toUpperCase();
    const P = prepare(rows); P.topic = topic; P.avoid = avoid;
    if (P.heads.length < 3) return [];
        const f = { phrase, word, cross, mash }[mode] || phrase;
    const out = new Set();
    for (let t = 0; t < n * 400 && out.size < n; t++) { const s = f(P, seed); if (s) out.add(s); }
    return [...out];
  }
  const bigramKeys = h => { const w = h.split(/\s+/).map(up); return w.slice(1).map((x, i) => w[i] + " " + x); };
  const api = { generate, bigramKeys };
  if (typeof module !== "undefined") module.exports = api; else root.Remix = api;
})(typeof self !== "undefined" ? self : globalThis);
