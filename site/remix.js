// Pure remix engine (no DOM) so it can be unit-tested in Node.
(function (root) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const norm = s => s.replace(/\s+/g, " ").trim();
  const STOP = new Set("a an the of in on at to for and or but with by from as is are be this that it its after over into".split(" "));

  // --- Markov (order 1: word -> next word) ---
  function buildMarkov(heads) {
    const next = new Map(), starts = [];
    for (const h of heads) {
      const w = norm(h).split(" ");
      if (w.length < 3) continue;
      starts.push([w[0]]);
      for (let i = 0; i < w.length; i++) {
        if (!next.has(w[i])) next.set(w[i], []);
        next.get(w[i]).push(i + 1 < w.length ? w[i + 1] : null);
      }
    }
    return { next, starts };
  }
  function markov(model, heads, seed) {
    for (let t = 0; t < 200; t++) {
      let start = pick(model.starts);
      if (seed) {
        const cands = [...model.next.keys()].filter(k => k.toLowerCase().includes(seed));
        if (cands.length) start = [pick(cands)];
      }
      const out = [...start];
      while (out.length < 18) {
        const n = pick(model.next.get(out[out.length - 1]) || [null]);
        if (n === null) break;
        out.push(n);
      }
      const s = out.join(" ");
      if (out.length >= 4 && !heads.includes(s) && (!seed || s.toLowerCase().includes(seed))) return s;
    }
    return null;
  }

  // --- Splice: split on : – — , and, then cross halves ---
  const SPLIT = /\s*(?::|\s[-–—]\s|,)\s*|\s+(?:and|but|as|despite|after|while)\s+/i;
  function splitParts(h) {
    const m = h.match(SPLIT);
    if (!m) return null;
    const i = m.index;
    return { a: h.slice(0, i), joiner: m[0], b: h.slice(i + m[0].length) };
  }
  function splice(heads, seed) {
    const parts = heads.map(splitParts).filter(Boolean);
    if (parts.length < 2) return null;
    for (let t = 0; t < 100; t++) {
      const x = pick(parts), y = pick(parts);
      if (x === y) continue;
      const s = norm(x.a + x.joiner + y.b);
      if ((!seed || s.toLowerCase().includes(seed)) && !heads.includes(s)) return s;
    }
    return null;
  }

  // --- Frame: swap the leading noun phrase (up to first verb-ish capitalised-run end) between headlines ---
  function frame(heads, seed) {
    const cut = h => { const w = h.split(" "); let i = 0; while (i < w.length - 2 && i < 4 && !(i > 0 && STOP.has(w[i].toLowerCase()))) i++; return { subj: w.slice(0, i).join(" "), rest: w.slice(i).join(" ") }; };
    const pool = heads.map(cut).filter(p => p.subj && p.rest);
    for (let t = 0; t < 100; t++) {
      const s = norm(pick(pool).subj + " " + pick(pool).rest);
      if ((!seed || s.toLowerCase().includes(seed)) && !heads.includes(s)) return s;
    }
    return null;
  }

  function generate(heads, { mode = "markov", n = 5, seed = "" } = {}) {
    seed = seed.trim().toLowerCase();
    const model = mode === "markov" ? buildMarkov(heads) : null;
    const out = new Set();
    for (let i = 0; i < n * 20 && out.size < n; i++) {
      const s = mode === "markov" ? markov(model, heads, seed) : mode === "splice" ? splice(heads, seed) : frame(heads, seed);
      if (s) out.add(s);
    }
    return [...out];
  }
  const api = { generate };
  if (typeof module !== "undefined") module.exports = api; else root.Remix = api;
})(typeof self !== "undefined" ? self : globalThis);
