const $ = id => document.getElementById(id);
let rows = [];
const saved = JSON.parse(localStorage.getItem("saved") || "[]");
const uniq = a => [...new Set(a.filter(Boolean))];
const fill = (id, vals) => vals.forEach(v => $(id).add(new Option(v, v)));

function pool() {
  const p = $("pub").value, y = $("year").value, t = $("tag").value;
  return rows.filter(r => (!p || r.p === p) && (!y || String(r.y) === y) && (!t || r.t.includes(t))).map(r => r.h);
}
function fit(el) {            // shrink text until it fits its poster
  const box = el.parentElement; let s = el.classList.contains("hero") ? 130 : 44;
  const txt = el.querySelector(".txt");
  txt.style.fontSize = s + "px";
  while (s > 14 && (txt.scrollHeight > txt.clientHeight || txt.scrollWidth > txt.clientWidth)) txt.style.fontSize = (s -= 2) + "px";
}
function poster(el, text, label) {
  el.innerHTML = "";
  const tag = document.createElement("div"), txt = document.createElement("div"), pin = document.createElement("button");
  tag.className = "tag"; tag.innerHTML = `<span>${label}</span><span>★ ★ ★</span>`;
  txt.className = "txt"; txt.textContent = text;
  pin.className = "pin"; pin.textContent = "📌"; pin.title = "Pin to the wall";
  pin.onclick = e => { e.stopPropagation(); saved.push(text); localStorage.setItem("saved", JSON.stringify(saved)); renderSaved(); };
  el.onclick = () => navigator.clipboard && navigator.clipboard.writeText(text);
  el.append(tag, txt, pin);
  el.style.setProperty("--tilt", (el.classList.contains("hero") ? 0 : (Math.random() * 3 - 1.5)) + "deg");
  fit(el);
}
function renderSaved() {
  $("saved").innerHTML = "";
  saved.forEach(s => { const e = document.createElement("span"); e.textContent = s; e.onclick = () => navigator.clipboard && navigator.clipboard.writeText(s); $("saved").append(e); });
}
const LABELS = ["EXCLUSIVE", "SHOCK", "LATEST", "EXTRA!", "BREAKING", "SPECIAL", "SCANDAL", "REVEALED"];
function run() {
  const heads = pool();
  const out = Remix.generate(heads, { mode: $("mode").value, n: 7, seed: $("seed").value });
  $("grid").innerHTML = "";
  if (!out.length) { $("hero").innerHTML = `<div class="empty">NO NEWS TODAY!<br><small>Try fewer filters.</small></div>`; return; }
  poster($("hero"), out[0], "FRONT PAGE");
  out.slice(1).forEach((t, i) => { const a = document.createElement("article"); a.className = "poster"; $("grid").append(a); poster(a, t, LABELS[i % LABELS.length]); });
}
(document.fonts ? document.fonts.load("40px Anton") : Promise.resolve()).catch(()=>{}).then(() => fetch("headlines.json")).then(r => r.json()).then(d => {
  rows = d.rows;
  $("meta").textContent = `${d.count} headlines in the archive`;
  $("date").textContent = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  fill("pub", uniq(rows.map(r => r.p)).sort());
  fill("year", uniq(rows.map(r => r.y)).sort().reverse());
  fill("tag", uniq(rows.flatMap(r => r.t)).sort());
  renderSaved(); run();
});
$("go").onclick = run;
$("seed").onkeydown = e => e.key === "Enter" && run();
["pub", "year", "tag", "mode"].forEach(i => $(i).onchange = run);
