// Thumbs up/down: stored locally, optionally sent to a Google Form, and fed back into the generator as an avoid-list.
(function (root) {
  const KEY = "ratings.v1";
  const cfg = root.RATING_CONFIG || {};
  let log = JSON.parse(localStorage.getItem(KEY) || "[]");          // [{h, v:1|-1, mode, ts}]
  let corpus = new Set(), shared = { headlines: [], bigrams: [] };

  const novel = h => root.Remix.bigramKeys(h).filter(b => !corpus.has(b));   // word pairs that only exist because of the remix

  function avoid() {
    const headlines = new Set(shared.headlines), bigrams = new Set(shared.bigrams), up = {}, down = {};
    for (const r of log) {
      if (r.v < 0) headlines.add(r.h);
      for (const b of novel(r.h)) (r.v > 0 ? up : down)[b] = ((r.v > 0 ? up : down)[b] || 0) + 1;
    }
    for (const [b, n] of Object.entries(down)) if (n >= 2 && n > (up[b] || 0) * 2) bigrams.add(b);   // a junction that keeps getting 👎
    return { headlines, bigrams };
  }
  function send(rec, topic) {
    if (!cfg.formUrl || !cfg.fields || !cfg.fields.headline) return;
    const body = new URLSearchParams();
    body.set(cfg.fields.headline, rec.h); body.set(cfg.fields.vote, rec.v > 0 ? "up" : "down");
    if (cfg.fields.mode) body.set(cfg.fields.mode, rec.mode);
    if (cfg.fields.topic) body.set(cfg.fields.topic, topic || "");
    fetch(cfg.formUrl, { method: "POST", mode: "no-cors", body }).catch(() => {});
  }
  root.Ratings = {
    init(rows, blocklist) { corpus = new Set(rows.flatMap(r => root.Remix.bigramKeys(r.h))); if (blocklist) shared = blocklist; },
    avoid,
    vote(h, v, mode, topic) {
      log = log.filter(r => r.h !== h); const rec = { h, v, mode, ts: Date.now() };
      log.push(rec); localStorage.setItem(KEY, JSON.stringify(log)); send(rec, topic);
    },
    get(h) { const r = log.find(x => x.h === h); return r ? r.v : 0; },
    stats() { return { up: log.filter(r => r.v > 0).length, down: log.filter(r => r.v < 0).length }; },
    exportCsv() { return "headline,vote,mode,time\n" + log.map(r => `"${r.h.replace(/"/g, '""')}",${r.v},${r.mode},${new Date(r.ts).toISOString()}`).join("\n"); }
  };
})(self);
