const $ = id => document.getElementById(id);
let rows = [];
const saved = JSON.parse(localStorage.getItem("saved") || "[]");
const uniq = a => [...new Set(a.filter(Boolean))];
const fill = (id, vals) => vals.forEach(v => $(id).add(new Option(v, v)));

function pool() {
  const p = $("pub").value, y = $("year").value, t = $("tag").value;
  return rows.filter(r => (!p || r.p === p) && (!y || String(r.y) === y) && (!t || r.t.includes(t)));
}
function fit(el) {            // shrink text until it fits its poster
  const box = el.parentElement; let s = el.classList.contains("hero") ? 130 : 44;
  const txt = el.querySelector(".txt");
  txt.style.fontSize = s + "px";
  while (s > 14 && (txt.scrollHeight > txt.clientHeight || txt.scrollWidth > txt.clientWidth)) txt.style.fontSize = (s -= 2) + "px";
}
async function downloadPoster(el, text, label) {
  await (document.fonts ? document.fonts.load("100px Anton") : Promise.resolve()).catch(() => {});
  const cs = getComputedStyle(el), tagCs = getComputedStyle(el.querySelector(".tag")), txtCs = getComputedStyle(el.querySelector(".txt"));
  const W = 1200, H = 900, B = 24, T = 86, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#111"; g.fillRect(0, 0, W, H);                                   // border
  g.fillStyle = cs.backgroundColor; g.fillRect(B, B, W - 2 * B, H - 2 * B);        // poster colour
  g.fillStyle = tagCs.backgroundColor; g.fillRect(B, B, W - 2 * B, T);             // label bar
  g.fillStyle = tagCs.color; g.textBaseline = "middle";
  g.font = "44px Anton, Impact, sans-serif"; g.textAlign = "left"; g.fillText(label.split("").join(" "), B + 28, B + T / 2 + 2);
  g.textAlign = "right"; g.fillText("★ ★ ★", W - B - 28, B + T / 2 + 2);
  // wrap + fit headline into the body
  const bx = B + 60, by = B + T + 40, bw = W - 2 * bx, bh = H - by - B - 70, words = text.toUpperCase().split(" ");
  let size = 320, lines;
  for (; size > 40; size -= 4) {
    g.font = `${size}px Anton, Impact, sans-serif`; lines = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > bw && cur) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
    if (lines.length * size * 1.0 <= bh && lines.every(l => g.measureText(l).width <= bw)) break;
  }
  g.fillStyle = txtCs.color; g.textAlign = "center"; g.textBaseline = "alphabetic";
  const lh = size * 1.0, top = by + (bh - lines.length * lh) / 2;
  lines.forEach((l, i) => g.fillText(l, W / 2, top + (i + 0.82) * lh));
  g.font = "30px Anton, Impact, sans-serif"; g.textAlign = "right"; g.globalAlpha = .6;
  g.fillText("THE DAILY CHICKEN", W - B - 28, H - B - 22); g.globalAlpha = 1;
  c.toBlob(b => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) + ".png";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, "image/png");
}
function poster(el, text, label) {
  el.innerHTML = "";
  const tag = document.createElement("div"), txt = document.createElement("div"), pin = document.createElement("button"), dl = document.createElement("button");
  tag.className = "tag"; tag.innerHTML = `<span>${label}</span><span>★ ★ ★</span>`;
  txt.className = "txt"; txt.textContent = text;
  pin.className = "pin"; pin.textContent = "📌"; pin.title = "Pin to the wall";
  pin.onclick = e => { e.stopPropagation(); saved.push(text); localStorage.setItem("saved", JSON.stringify(saved)); renderSaved(); };
  dl.className = "pin dl"; dl.textContent = "⬇ PNG"; dl.title = "Download poster as PNG";
  dl.onclick = e => { e.stopPropagation(); downloadPoster(el, text, label); };
  el.onclick = () => navigator.clipboard && navigator.clipboard.writeText(text);
  const up = document.createElement("button"), down = document.createElement("button");
  up.className = down.className = "pin vote"; up.textContent = "👍"; down.textContent = "👎";
  up.title = "Good remix"; down.title = "Bad remix – show me another";
  const mark = () => { const v = Ratings.get(text); up.classList.toggle("on", v > 0); down.classList.toggle("on", v < 0); };
  up.onclick = e => { e.stopPropagation(); Ratings.vote(text, 1, $("mode").value, $("tag").value); mark(); stats(); };
  down.onclick = e => {
    e.stopPropagation(); Ratings.vote(text, -1, $("mode").value, $("tag").value); stats();
    const next = Remix.generate(pool(), opts(1)).filter(t => t !== text)[0];       // swap in a fresh one
    if (next) { el.classList.add("swap"); setTimeout(() => { poster(el, next, label); el.classList.remove("swap"); }, 180); } else mark();
  };
  mark();
  const bar = document.createElement("div"); bar.className = "bar"; bar.append(up, down, dl, pin);
  el.append(tag, txt, bar);
  el.style.setProperty("--tilt", (el.classList.contains("hero") ? 0 : (Math.random() * 3 - 1.5)) + "deg");
  fit(el);
}
function renderSaved() {
  $("saved").innerHTML = "";
  saved.forEach(s => { const e = document.createElement("span"); e.textContent = s; e.onclick = () => navigator.clipboard && navigator.clipboard.writeText(s); $("saved").append(e); });
}
const opts = n => ({ mode: $("mode").value, n, seed: $("seed").value, topic: $("topic").checked, avoid: Ratings.avoid() });
function stats() { const s = Ratings.stats(); $("rated").textContent = s.up + s.down ? `You've rated ${s.up + s.down} (${s.up} 👍 · ${s.down} 👎)` : ""; }
const LABELS = ["EXCLUSIVE", "SHOCK", "LATEST", "EXTRA!", "BREAKING", "SPECIAL", "SCANDAL", "REVEALED"];
function run() {
  const heads = pool();
  const out = Remix.generate(heads, opts(7));
  $("grid").innerHTML = "";
  if (!out.length) { $("hero").innerHTML = `<div class="empty">NO NEWS TODAY!<br><small>Try fewer filters.</small></div>`; return; }
  poster($("hero"), out[0], "FRONT PAGE");
  out.slice(1).forEach((t, i) => { const a = document.createElement("article"); a.className = "poster"; $("grid").append(a); poster(a, t, LABELS[i % LABELS.length]); });
}
const load = u => fetch(u).then(r => r.json());
(document.fonts ? document.fonts.load("40px Anton") : Promise.resolve()).catch(()=>{}).then(() => Promise.all([load("headlines.json"), load("blocklist.json").catch(() => null)])).then(([d, block]) => {
  rows = d.rows; Ratings.init(rows, block); stats();
  $("meta").textContent = `${d.count} headlines in the archive`;
  $("date").textContent = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  fill("pub", uniq(rows.map(r => r.p)).sort());
  fill("year", uniq(rows.map(r => r.y)).sort().reverse());
  fill("tag", uniq(rows.flatMap(r => r.t)).sort());
  renderSaved(); run();
});
$("go").onclick = run;
$("seed").onkeydown = e => e.key === "Enter" && run();
["pub", "year", "tag", "mode", "topic"].forEach(i => $(i).onchange = run);

$("export").onclick = () => { const b = new Blob([Ratings.exportCsv()], { type: "text/csv" }), l = document.createElement("a"); l.href = URL.createObjectURL(b); l.download = "my-ratings.csv"; l.click(); };
