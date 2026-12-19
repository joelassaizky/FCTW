const $ = id => document.getElementById(id);
let heads = [];
const saved = JSON.parse(localStorage.getItem("saved") || "[]");
function renderSaved() {
  $("saved").innerHTML = "";
  saved.forEach(s => { const li = document.createElement("li"); li.textContent = s; li.onclick = () => navigator.clipboard.writeText(s); $("saved").append(li); });
}
function run() {
  const out = Remix.generate(heads, { mode: $("mode").value, n: +$("n").value, seed: $("seed").value });
  $("out").innerHTML = "";
  if (!out.length) $("out").innerHTML = "<li>No results – try another mode or seed.</li>";
  out.forEach(s => {
    const li = document.createElement("li"), t = document.createElement("span"), b = document.createElement("button");
    t.textContent = s; b.textContent = "★"; b.title = "Save";
    li.onclick = () => navigator.clipboard.writeText(s);
    b.onclick = e => { e.stopPropagation(); saved.push(s); localStorage.setItem("saved", JSON.stringify(saved)); renderSaved(); };
    li.append(t, b); $("out").append(li);
  });
}
fetch("headlines.json").then(r => r.json()).then(d => {
  heads = d.headlines;
  $("meta").textContent = `${d.count} source headlines · updated ${d.updated}`;
  renderSaved(); run();
});
$("go").onclick = run;
