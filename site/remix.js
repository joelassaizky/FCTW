// Grammar-aware remix engine (no DOM). Rows are {h: "HEADLINE TEXT", g: "N VB PREP …"} (one POS code per word).
// Codes: N NP (noun sg/pl) · VB VZ VD VG (verb base/3rd-person-singular/past/-ing) · ADJ ADV · PREP DET CONJ PRON AUX TO NUM · X other · P punctuation
(function (root) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const WORD = new Set(["N", "NP", "VB", "VZ", "VD", "VG", "ADJ", "ADV"]);        // swappable content classes
  const NPCH = new Set(["DET", "NUM", "ADJ", "N", "NP"]);                    // allowed inside a noun phrase
  const DETW = /^(MY|YOUR|HIS|HER|OUR|THEIR|ITS|NO|ALL|SOME|ANY|EVERY|EACH|THIS|THAT|THESE|THOSE|THE|A|AN)$/;
  const up = w => w.toUpperCase().replace(/[^A-Z0-9']/g, "");
  const DIALS = {
    shock: ["Violence", "Death", "Sex", "Crime", "Abuse", "Dread", "Demon", "Scatology", "Fear"],
    pun: ["Pun", "Humour", "Satire", "Sarcasm"],
    local: ["SA Vernacular", "South Africa", "Afrikaans", "Zulu", "Joburg", "Mandela", "Rural"]
  };
  const BAD_END = new Set(["PREP", "DET", "CONJ", "TO", "AUX", "ADJ_"]);
  const BAD_START = new Set(["CONJ"]);

  // each token remembers the real headline it came from (src) -> used for the "where it came from" view
  const toks = r => { const w = r.h.split(/\s+/), g = r.g.split(" "); return w.map((x, i) => ({ w: x, g: g[i], src: r })); };
  const text = t => t.map(x => x.w).join(" ");

  // rows = the pool to draw words/phrases from (may be filtered); statRows = the whole archive, used to learn grammar
  // statistics so a small filtered pool (e.g. one paper + one year) still gets sensible grammar checks.
  function prepare(rows, statRows, philo) {
    const all = (statRows || rows).filter(r => r.g).map(r => ({ ...r, topics: r.t || [] }));
    all.forEach(h => (h.t = toks(h)));
    const byH = new Map(all.map(h => [h.h, h]));
    const heads = rows.filter(r => r.g).map(r => byH.get(r.h)).filter(Boolean);
    const seen = new Set(all.map(r => r.h));
    const tri = new Map(), bi = new Map();
    const byTag = {}, chunks = [], wt = {}, pairs = new Set();
    // topic tags: skip very common "style" tags (Pun, Humour…) so a shared tag really means a shared subject
    const tc = {}; all.forEach(r => r.topics.forEach(x => (tc[x] = (tc[x] || 0) + 1)));
    all.forEach(r => (r.tp = r.topics.filter(x => tc[x] <= 0.15 * all.length)));
    all.forEach(r => (r.fl = Object.fromEntries(Object.entries(DIALS).map(([k, v]) => [k, r.topics.some(t => v.includes(t))]))));
    for (const r of all) {
      const s = ["^", ...r.t.map(x => x.g), "$"];
      const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
      for (let i = 0; i + 1 < s.length; i++) inc(bi, s[i] + " " + s[i + 1]);
      for (let i = 0; i + 2 < s.length; i++) inc(tri, s[i] + " " + s[i + 1] + " " + s[i + 2]);
      r.t.forEach(x => { const k = up(x.w); (wt[k] = wt[k] || {})[x.g] = (wt[k][x.g] || 0) + 1; });
      for (let i = 1; i < r.t.length; i++) pairs.add(up(r.t[i - 1].w) + " " + up(r.t[i].w));
    }
    for (const r of heads) for (const c of nounPhrases(r.t)) chunks.push({ ...c, src: r });
    // only words the tagger is consistent about may be swapped in (avoids noun/verb mix-ups like RED, COP)
    const solid = (w, g) => { const c = wt[up(w)], tot = Object.values(c).reduce((a, b) => a + b, 0); return c[g] / tot >= 0.8; };
    for (const r of heads) for (const x of r.t) if (WORD.has(x.g) && solid(x.w, x.g)) (byTag[x.g] = byTag[x.g] || []).push({ w: x.w, src: r });
    return { heads, seen, tri, bi, byTag, chunks, pairs, chains: {}, V: prepareVoice(philo) };
  }

  // Philosophy voice: fragments of sayings, tagged the same way as headlines, used as a second word/phrase source.
  // Fragments are grouped by author so each result speaks in ONE voice.
  function prepareVoice(philo) {
    if (!philo || !philo.length) return null;
    const all = philo.filter(r => r.g).map(r => ({ ...r, topics: r.t || [], tp: [], fl: {} }));
    all.forEach(h => (h.t = toks(h)));
    const group = heads => {
      const wt = {}, byTag = {}, chunks = [];
      for (const r of heads) { r.t.forEach(x => { const k = up(x.w); (wt[k] = wt[k] || {})[x.g] = (wt[k][x.g] || 0) + 1; }); for (const c of nounPhrases(r.t)) chunks.push({ ...c, src: r }); }
      for (const r of heads) for (const x of r.t) if (WORD.has(x.g)) { const c = wt[up(x.w)], tot = Object.values(c).reduce((a, b) => a + b, 0); if (c[x.g] / tot >= 0.8) (byTag[x.g] = byTag[x.g] || []).push({ w: x.w, src: r }); }
      return { heads, byTag, chunks, chain: null };
    };
    const by = {}; all.forEach(r => (by[r.meta ? r.meta.a : "?"] = by[r.meta ? r.meta.a : "?"] || []).push(r));
    const flat = t => " " + t.toUpperCase().replace(/[^A-Z0-9' -]+/g, " ").replace(/\s+/g, " ").trim() + " ";
    const fulls = [...new Set(all.map(r => r.meta && r.meta.full).filter(Boolean))].map(flat);
    return { groups: Object.values(by).map(group), fulls, flat };
  }

  // maximal noun phrases: (DET|NUM|ADJ|N|NP)+ ending in a noun
  function nounPhrases(t) {
    const out = []; let i = 0;
    while (i < t.length) {
      const inNP = x => NPCH.has(x.g) || DETW.test(x.w.toUpperCase());
      if (!inNP(t[i])) { i++; continue; }
      let j = i; while (j < t.length && inNP(t[j])) j++;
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
  function valid(P, tk, seed, relax) {
    if (tk.length < 3 || tk.length > 8) return false;
    const s = text(tk);
    if (P.seen.has(s) || (seed && !s.toUpperCase().includes(seed))) return false;
    if (P.avoid) {
      if (P.avoid.headlines.has(s)) return false;
      for (let i = 1; i < tk.length; i++) if (P.avoid.bigrams.has(up(tk[i - 1].w) + " " + up(tk[i].w))) return false;
    }
    if (BAD_END.has(tk[tk.length - 1].g) || BAD_START.has(tk[0].g) || /^(BE|IS|ARE|WAS|WERE|AM|HAS|HAVE|DO|DOES|WOULD|COULD|WILL|NOT|THEE|THOU)$/.test(tk[tk.length - 1].w.toUpperCase())) return false;
    const g = ["^", ...tk.map(x => x.g), "$"];
    for (let i = 0; i + 2 < g.length; i++) if ((P.tri.get(g[i] + " " + g[i + 1] + " " + g[i + 2]) || 0) < (relax ? 0 : 2)) return false;
    for (let i = 0; i + 1 < g.length; i++) if ((P.bi.get(g[i] + " " + g[i + 1]) || 0) < (relax ? 0 : 3)) return false;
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
    return valid(P, tk, seed) ? tk : null;
  }

  // 2) Word swap: replace 1–2 nouns/verbs/adjectives with a word of exactly the same class.
  function word(P, seed) {
    const A = pick(seeded(P, seed)), tk = A.t.map(x => ({ ...x }));
    const slots = tk.map((x, i) => (WORD.has(x.g) ? i : -1)).filter(i => i >= 0);
    if (!slots.length) return null;
    const n = Math.random() < 0.6 ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const i = pick(slots), cand = (P.byTag[tk[i].g] || []).filter(x => up(x.w) !== up(tk[i].w) && x.src !== A && (!P.topic || share(A, x.src)));
      if (cand.length) { const d = pick(cand); tk[i].w = d.w; tk[i].src = d.src; }
    }
    return valid(P, tk, seed) ? tk : null;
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
    return valid(P, tk, seed) ? tk : null;
  }

  // 5) Mad-lib: put the user's own subject into the slot of a noun phrase of the same number.
  function madlib(P, seed, _, custom) {
    const A = pick(seeded(P, seed));
    const cs = nounPhrases(A.t).filter(c => c.plural === custom.plural && (c.from === 0 || A.t[c.from - 1].g === "PREP"));
    if (!cs.length) return null;
    const subj = cs.filter(c => c.from === 0), c = subj.length && Math.random() < 0.85 ? pick(subj) : pick(cs);
    const tk = [...A.t.slice(0, c.from), { w: custom.text, g: custom.plural ? "NP" : "N", src: null }, ...A.t.slice(c.to)];
    return valid(P, tk, seed) ? tk : null;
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
    return valid(P, tk, seed) ? tk : null;
  }

  // 6) Philosophy voice. Either an "aphorism" chained from the thinkers' own clauses, or a real headline's grammar
  //    with some phrases/words swapped for ones from the sayings (same part of speech, so it still parses like a headline).
  function voice(P, seed) {
    const tk = voiceTokens(P, seed);
    if (!tk) return null;
    const flat = P.V.flat(text(tk));
    return P.V.fulls.some(f => f.includes(flat)) ? null : tk;      // never hand back (part of) an original saying
  }
  function voiceTokens(P, seed) {
    if (!P.V) return null;
    const G = pick(P.V.groups);                                   // one thinker per result
    if (Math.random() < 0.3) {                                    // aphorism chained from that thinker's own clauses
      const C = G.chain || (G.chain = buildChain(G.heads)), tk = [pick(C.starts)];
      while (tk.length < 9) { const l = tk[tk.length - 1], n = pick(C.next.get(l.w + "|" + l.g) || [null]); if (!n) break; tk.push(n); }
      return valid(P, tk, seed, true) ? tk : null;
    }
    // Otherwise: a real headline's grammar, with (almost) all of its content words replaced by the thinker's vocabulary.
    const A = pick(seeded(P, seed));
    let tk = A.t.map(x => ({ ...x }));
    const cs = nounPhrases(tk);
    if (cs.length && Math.random() < 0.6) {
      const c = pick(cs), cand = G.chunks.filter(k => k.plural === c.plural);
      if (cand.length) tk = [...tk.slice(0, c.from), ...pick(cand).words, ...tk.slice(c.to)];
    }
    const slots = tk.map((x, i) => (WORD.has(x.g) && x.src && !x.src.meta ? i : -1)).filter(i => i >= 0);
    while (slots.length) {
      const i = slots.splice(Math.floor(Math.random() * slots.length), 1)[0], cand = (G.byTag[tk[i].g] || []).filter(x => up(x.w) !== up(tk[i].w));
      if (!cand.length) return null;
      const d = pick(cand); tk[i] = { ...tk[i], w: d.w, src: d.src };
    }
    if (tk.some(x => x.src && !x.src.meta && (WORD.has(x.g) || x.g === "X" || x.g === "NUM"))) return null;   // no stray headline words (names, possessives…)
    const ph = tk.filter(x => x.src && x.src.meta).length;
    if (ph < 2 || ph / tk.length < 0.5) return null;
    return valid(P, tk, seed) ? tk : null;
  }

  // Build the public result: text, colour-coded parts and the list of real headlines used.
  function result(tk) {
    const sources = [], idx = new Map();
    const parts = tk.map(x => {
      if (!x.src) return { w: x.w, s: -1 };
      if (!idx.has(x.src)) { idx.set(x.src, sources.length); sources.push({ h: x.src.h, p: x.src.p || null, y: x.src.y || null, topics: x.src.topics, fl: x.src.fl, meta: x.src.meta || null }); }
      return { w: x.w, s: idx.get(x.src) };
    });
    return { text: text(tk), parts, sources };
  }
  // Style dials (0–100, 50 = neutral): probabilistically keep/skip results by how many of their sources carry the dial's tags.
  function accept(dials, r) {
    const hs = r.sources.filter(x => !x.meta);        // dials only look at the real headlines
    if (!hs.length) return true;
    let p = 1;
    for (const k of Object.keys(DIALS)) {
      const d = dials[k] == null ? 50 : dials[k], f = hs.filter(x => x.fl[k]).length / hs.length;
      if (d >= 50) p *= 1 - ((d - 50) / 50) * 0.9 * (1 - f); else p *= 1 - ((50 - d) / 50) * 0.9 * f;
    }
    return Math.random() < p;
  }

  function generate(rows, { mode = "phrase", n = 5, seed = "", topic = true, avoid = null, dials = {}, custom = null, stats = null, philo = null } = {}) {
    seed = seed.trim().toUpperCase();
    const P = prepare(rows, stats, philo); P.topic = topic; P.avoid = avoid;
    if (P.heads.length < 2) return [];
    const cu = custom && custom.text && custom.text.trim() ? { text: custom.text.trim().toUpperCase(), plural: !!custom.plural } : null;
    const f = cu ? madlib : { phrase, word, cross, mash, philosophy: voice }[mode] || phrase;
    const neutral = Object.keys(DIALS).every(k => dials[k] == null || dials[k] === 50);
    const out = new Map();
    for (let t = 0, max = Math.max(3000, n * (neutral ? 400 : 1500)); t < max && out.size < n; t++) {
      const tk = f(P, seed, null, cu); if (!tk) continue;
      const r = result(tk);
      if (!out.has(r.text) && accept(dials, r)) out.set(r.text, r);
    }
    return [...out.values()];
  }
  const bigramKeys = h => { const w = h.split(/\s+/).map(up); return w.slice(1).map((x, i) => w[i] + " " + x); };
  const api = { generate, bigramKeys, DIALS };
  if (typeof module !== "undefined") module.exports = api; else root.Remix = api;
})(typeof self !== "undefined" ? self : globalThis);
