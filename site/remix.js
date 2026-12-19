// Pure remix engine (no DOM) so it can be unit-tested in Node.
(function (root) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const words = s => s.replace(/\s+/g, " ").trim().split(" ");
  const STOP = new Set("A AN THE OF IN ON AT TO FOR AND OR BUT WITH BY FROM AS IS ARE BE THIS THAT IT ITS AFTER OVER INTO MY I YOU".split(" "));
  const up = w => w.toUpperCase().replace(/[^A-Z0-9']/g, "");
  const ok = (s, heads, seed) => s.split(" ").length >= 3 && !STOP.has(up(s.split(" ").pop())) && s.length <= 60 && !heads.has(s) && (!seed || s.toUpperCase().includes(seed));

  // Markov chain, order 2 (coherent) or 1 (wilder).
  function buildMarkov(heads, order) {
    const next = new Map(), starts = [];
    for (const h of heads) {
      const w = words(h);
      if (w.length <= order) continue;
      starts.push(w.slice(0, order));
      for (let i = 0; i + order <= w.length; i++) {
        const k = w.slice(i, i + order).join(" ");
        if (!next.has(k)) next.set(k, []);
        next.get(k).push(i + order < w.length ? w[i + order] : null);
      }
    }
    return { next, starts, order };
  }
  function markov(m, set, seed) {
    let start = pick(m.starts);
    if (seed) {
      const c = [...m.next.keys()].filter(k => k.toUpperCase().includes(seed));
      if (c.length) start = pick(c).split(" ");
    }
    const out = [...start];
    while (out.length < 12) {
      const n = pick(m.next.get(out.slice(-m.order).join(" ")) || [null]);
      if (n === null) break;
      out.push(n);
    }
    const s = out.join(" ");
    return ok(s, set, seed) ? s : null;
  }

  const withSeed = (heads, seed) => { const m = seed ? heads.filter(h => h.toUpperCase().includes(seed)) : []; return m.length ? m : heads; };

  // Crossover: first half of A + second half of B, joined on a word they share.
  function crossover(heads, set, seed) {
    const A = words(pick(withSeed(heads, seed))), B = words(pick(heads));
    const pairs = [];
    A.forEach((a, i) => B.forEach((b, j) => {
      if (up(a) && up(a) === up(b) && i < A.length - 1 + 1 && j < B.length) pairs.push([i, j, STOP.has(up(a)) ? 0 : 1]);
    }));
    const good = pairs.filter(p => p[2]), use = good.length ? good : pairs;
    if (!use.length) return null;
    const [i, j] = pick(use);
    const s = [...A.slice(0, i + 1), ...B.slice(j + 1)].join(" ");
    return ok(s, set, seed) && s !== A.join(" ") && s !== B.join(" ") ? s : null;
  }

  // Swap: replace one word in a headline with a word seen in the same context elsewhere.
  function swap(heads, set, seed, ctx) {
    const A = words(pick(withSeed(heads, seed))), i = Math.floor(Math.random() * A.length);
    const prev = A[i - 1] && up(A[i - 1]), nxt = A[i + 1] && up(A[i + 1]);
    const c = ctx.filter(x => (prev && x.prev === prev) || (nxt && x.next === nxt)).filter(x => up(x.w) !== up(A[i]));
    if (!c.length) return null;
    const B = A.slice(); B[i] = pick(c).w;
    const s = B.join(" ");
    return ok(s, set, seed) ? s : null;
  }
  function buildCtx(heads) {
    const ctx = [];
    for (const h of heads) { const w = words(h); w.forEach((x, i) => ctx.push({ w: x, prev: w[i - 1] && up(w[i - 1]), next: w[i + 1] && up(w[i + 1]) })); }
    return ctx;
  }

  function generate(heads, { mode = "crossover", n = 5, seed = "" } = {}) {
    seed = seed.trim().toUpperCase();
    const set = new Set(heads), out = new Set();
    if (heads.length < 2) return [];
    const m2 = mode === "markov" && buildMarkov(heads, 2), m1 = mode === "markov" && buildMarkov(heads, 1);
    const ctx = mode === "swap" && buildCtx(heads);
    for (let t = 0; t < n * 300 && out.size < n; t++) {
      const s = mode === "markov" ? markov(t % 3 ? m2 : m1, set, seed) : mode === "swap" ? swap(heads, set, seed, ctx) : crossover(heads, set, seed);
      if (s) out.add(s);
    }
    return [...out];
  }
  const api = { generate };
  if (typeof module !== "undefined") module.exports = api; else root.Remix = api;
})(typeof self !== "undefined" ? self : globalThis);
