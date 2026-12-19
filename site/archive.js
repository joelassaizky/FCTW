const $ = id => document.getElementById(id);
const STOP = new Set("A AN THE OF IN ON AT TO FOR AND OR BUT WITH BY FROM AS IS ARE BE THIS THAT IT ITS AFTER OVER INTO MY I YOU WE HE SHE THEY HIS HER OUR NO NOT ALL ANY ONE WHO WHAT HOW WHY".split(" "));
const norm = w => w.toUpperCase().replace(/[^A-Z0-9'-]/g, "");
let rows = [], shown = 60, sel = { q: "", pub: "", year: "", tag: "" };

const countBy = (arr, f) => { const m = new Map(); for (const x of arr) for (const k of [].concat(f(x))) if (k != null && k !== "") m.set(k, (m.get(k) || 0) + 1); return m; };
const topN = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n);

function filtered(skip) {      // `skip` lets each chart ignore its own filter, so you can still see/switch the other options
  const q = sel.q.trim().toUpperCase();
  return rows.filter(r => (skip === "pub" || !sel.pub || r.p === sel.pub) && (skip === "year" || !sel.year || String(r.y) === sel.year)
    && (skip === "tag" || !sel.tag || r.t.includes(sel.tag)) && (!q || r.h.toUpperCase().includes(q)));
}
function hbars(el, entries, key) {
  el.innerHTML = ""; const max = Math.max(1, ...entries.map(e => e[1]));
  for (const [label, n] of entries) {
    const b = document.createElement("button"); b.type = "button"; b.className = "hb" + (key && sel[key] === String(label) ? " on" : "");
    b.innerHTML = `<span class="l"></span><span class="bar"><i style="width:${(n / max) * 100}%"></i></span><span class="n">${n}</span>`;
    b.querySelector(".l").textContent = label; b.setAttribute("role", "listitem");
    b.onclick = () => { if (key === "word") { sel.q = sel.q.toUpperCase() === label ? "" : label; $("q").value = sel.q; } else sel[key] = sel[key] === String(label) ? "" : String(label); sync(); render(); };
    el.append(b);
  }
  if (!entries.length) el.textContent = "–";
}
function vbars(el, years) {
  el.innerHTML = ""; const all = [...new Set(rows.map(r => r.y).filter(Boolean))].sort(), m = countBy(filtered("year"), r => r.y);
  const max = Math.max(1, ...all.map(y => m.get(y) || 0));
  for (const y of all) {
    const n = m.get(y) || 0, b = document.createElement("button"); b.type = "button"; b.className = "vb" + (sel.year === String(y) ? " on" : "");
    b.innerHTML = `<span class="n">${n || ""}</span><span class="bar"><i style="height:${(n / max) * 100}%"></i></span><span class="l">${String(y).slice(2)}</span>`;
    b.title = `${y}: ${n}`; b.setAttribute("role", "listitem");
    b.onclick = () => { sel.year = sel.year === String(y) ? "" : String(y); sync(); render(); };
    el.append(b);
  }
}
function render() {
  const all = filtered(), s = $("sort").value;
  const sorted = all.slice().sort(s === "new" ? (a, b) => (b.y || 0) - (a.y || 0) || a.h.localeCompare(b.h) : s === "old" ? (a, b) => (a.y || 9999) - (b.y || 9999) || a.h.localeCompare(b.h) : s === "len" ? (a, b) => a.h.length - b.h.length || a.h.localeCompare(b.h) : (a, b) => a.h.localeCompare(b.h));
  $("summary").textContent = `${all.length} of ${rows.length} headlines` + (all.length === rows.length ? "" : " match");
  vbars($("c-year"));
  hbars($("c-pub"), topN(countBy(filtered("pub"), r => r.p), 12), "pub");
  hbars($("c-tag"), topN(countBy(filtered("tag"), r => r.t), 12), "tag");
  hbars($("c-word"), topN(countBy(all, r => [...new Set(r.h.split(/\s+/).map(norm).filter(w => w.length > 2 && !STOP.has(w)))]), 12), "word");
  const ul = $("list"); ul.innerHTML = "";
  for (const r of sorted.slice(0, shown)) {
    const li = document.createElement("li"), h = document.createElement("b"), meta = document.createElement("span");
    h.textContent = r.h; meta.className = "meta"; meta.textContent = [r.p, r.y].filter(Boolean).join(" · ");
    li.append(h, meta);
    const tags = document.createElement("span"); tags.className = "tags";
    for (const t of r.t) { const c = document.createElement("button"); c.type = "button"; c.className = "tagchip"; c.textContent = t; c.onclick = () => { sel.tag = t; sync(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); }; tags.append(c); }
    li.append(tags); ul.append(li);
  }
  $("more").hidden = sorted.length <= shown; $("more").textContent = `Show more (${sorted.length - shown} left)`;
  const p = new URLSearchParams(); for (const k of ["pub", "year", "tag"]) if (sel[k]) p.set(k, sel[k]);
  $("remix").href = "index.html" + (p.toString() ? "?" + p : "");
  const qs = new URLSearchParams(Object.entries(sel).filter(([, v]) => v)).toString();
  history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
}
function sync() { for (const k of ["pub", "year", "tag"]) $(k).value = sel[k]; shown = 60; }

fetch("headlines.json").then(r => r.json()).then(d => {
  rows = d.rows; $("meta").textContent = `${d.count} headlines`;
  const fill = (id, vals) => vals.forEach(v => $(id).add(new Option(v, v)));
  fill("pub", [...new Set(rows.map(r => r.p).filter(Boolean))].sort());
  fill("year", [...new Set(rows.map(r => r.y).filter(Boolean))].sort().reverse());
  fill("tag", [...new Set(rows.flatMap(r => r.t))].sort());
  const u = new URLSearchParams(location.search);
  for (const k of Object.keys(sel)) if (u.get(k)) sel[k] = u.get(k);
  $("q").value = sel.q; sync(); render();
});
$("q").oninput = e => { sel.q = e.target.value; shown = 60; render(); };
for (const k of ["pub", "year", "tag"]) $(k).onchange = e => { sel[k] = e.target.value; shown = 60; render(); };
$("sort").onchange = render;
$("more").onclick = () => { shown += 60; render(); };
$("clear").onclick = () => { sel = { q: "", pub: "", year: "", tag: "" }; $("q").value = ""; sync(); render(); };
