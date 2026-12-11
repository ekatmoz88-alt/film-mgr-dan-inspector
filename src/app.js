import {parseDan,toRows,toCsv,decodeDanBuffer,getReperPoints,getFilmLayers} from "./parser.js";
const $ = id => document.getElementById(id); let current = null; let currentName = "";
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function download(name, content, type) { const a=document.createElement("a"); const url=URL.createObjectURL(new Blob([content],{type})); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url); }


function renderFilmLayers(parsed) {
  const layers = getFilmLayers(parsed);
  const target = $("layers");
  $("layers-meta").textContent = layers.length + " слоёв";
  if (!layers.length) {
    target.innerHTML = '<p class="chart-empty">Нет данных о слоях: FilmsCount не задан корректно.</p>';
    return;
  }
  target.innerHTML = '<div class="layers-table-wrap"><table class="layers-table"><thead><tr><th>№</th><th>Материал</th><th>Толщина (H)</th></tr></thead><tbody>' + layers.map(layer =>
    '<tr><td class="layer-number">' + layer.number + '</td><td>' + (layer.material === null ? '<span class="missing">— нет параметра —</span>' : esc(layer.material)) + '</td><td><code>' + (layer.thickness === null ? '<span class="missing">— нет параметра —</span>' : esc(layer.thickness)) + '</code></td></tr>'
  ).join('') + '</tbody></table></div>';
}
\nfunction renderReperChart(parsed) {
  const points = getReperPoints(parsed);
  const target = $("chart");
  if (points.length < 2) {
    target.innerHTML = '<p class="chart-empty">В секции [Reper] нет двух числовых пар для построения графика.</p>';
    $("chart-meta").textContent = points.length ? "Найдена 1 точка" : "Данные не найдены";
    return;
  }

  const width = 820, height = 340;
  const pad = { left: 72, right: 24, top: 20, bottom: 58 };
  const plotW = width - pad.left - pad.right, plotH = height - pad.top - pad.bottom;
  let minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
  let minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
  if (minX === maxX) { minX -= 1; maxX += 1; }
  if (minY === maxY) { const d = Math.abs(minY) * 0.05 || 1; minY -= d; maxY += d; }
  const x = value => pad.left + (value - minX) / (maxX - minX) * plotW;
  const y = value => pad.top + (maxY - value) / (maxY - minY) * plotH;
  const fmt = value => Number(value.toPrecision(5)).toString();
  const ticks = 5;
  let grid = "";
  for (let i = 0; i <= ticks; i++) {
    const gx = pad.left + plotW * i / ticks;
    const gy = pad.top + plotH * i / ticks;
    const xv = minX + (maxX - minX) * i / ticks;
    const yv = maxY - (maxY - minY) * i / ticks;
    grid += `<line class="grid-line" x1="${gx}" y1="${pad.top}" x2="${gx}" y2="${pad.top + plotH}"/>`;
    grid += `<line class="grid-line" x1="${pad.left}" y1="${gy}" x2="${pad.left + plotW}" y2="${gy}"/>`;
    grid += `<text class="tick-label" x="${gx}" y="${pad.top + plotH + 22}" text-anchor="middle">${esc(fmt(xv))}</text>`;
    grid += `<text class="tick-label" x="${pad.left - 12}" y="${gy + 4}" text-anchor="end">${esc(fmt(yv))}</text>`;
  }
  const line = points.map((p, i) => (i ? "L" : "M") + x(p.x).toFixed(2) + "," + y(p.y).toFixed(2)).join(" ");
  const dots = points.map(p => `<circle class="chart-dot" cx="${x(p.x)}" cy="${y(p.y)}" r="2.8"><title>X: ${esc(p.x)} · Y: ${esc(p.y)}</title></circle>`).join("");
  target.innerHTML = `<div class="chart-scroll"><svg class="plot" viewBox="0 0 ${width} ${height}" role="img" aria-label="График числовых значений секции Reper">${grid}<path class="axis-line" d="M${pad.left} ${pad.top} V${pad.top + plotH} H${pad.left + plotW}"/><path class="chart-line" d="${line}"/>${dots}<text class="axis-label" x="${pad.left + plotW / 2}" y="${height - 10}" text-anchor="middle">Ключ секции [Reper]</text><text class="axis-label" transform="translate(18 ${pad.top + plotH / 2}) rotate(-90)" text-anchor="middle">Значение</text></svg></div>`;
  $("chart-meta").textContent = points.length + " точек · числовые пары из [Reper]";
}

async function openFile(file) {
  const buffer=await file.arrayBuffer();
  const {text,encoding}=decodeDanBuffer(buffer);
  current=parseDan(text); currentName=file.name; $("filename").textContent=file.name; $("encoding").textContent=encoding+" · "+current.lineCount+" строк";
  $("source").textContent=text; $("workspace").hidden=false; $("drop").hidden=true;
  const error=current.issues.filter(x=>x.level==="error").length, warn=current.issues.filter(x=>x.level==="warning").length;
  $("stats").innerHTML=[["Секций",Object.keys(current.sections).length],["Слоёв",current.filmCount??"—"],["Замечаний",current.issues.length]].map(([k,v])=>`<div class="stat"><small>${k}</small><strong>${v}</strong></div>`).join("");
  $("status").textContent=error?"Есть ошибки":warn?"Есть предупреждения":"Структура без замечаний"; $("status").className="status "+(error?"bad":warn?"warn":"good");
  $("issues").innerHTML=current.issues.length?current.issues.map(x=>`<div class="issue ${x.level}"><b>${x.level==="error"?"ОШИБКА":x.level==="warning"?"ПРЕДУПРЕЖДЕНИЕ":"ИНФО"}</b><span>${esc(x.message)}</span></div>`).join(""):'<p class="clean">Структурных замечаний не найдено.</p>';
  $("sections").innerHTML=Object.entries(current.sections).map(([name,values])=>`<details open><summary>[${esc(name)}] <span>${Object.keys(values).length} параметров</span></summary><div class="kv">${Object.entries(values).map(([k,v])=>`<div><code>${esc(k)}</code><span>${esc(v)}</span></div>`).join("")}</div></details>`).join("");
  renderFilmLayers(current);
  renderReperChart(current);
}
$("file").addEventListener("change",e=>{if(e.target.files[0])openFile(e.target.files[0]);});
$("drop").addEventListener("dragover",e=>{e.preventDefault();$("drop").classList.add("over");});
$("drop").addEventListener("dragleave",()=> $("drop").classList.remove("over"));
$("drop").addEventListener("drop",e=>{e.preventDefault();$("drop").classList.remove("over");const f=e.dataTransfer.files[0];if(f)openFile(f);});
$("reset").addEventListener("click",()=>{$("workspace").hidden=true;$("drop").hidden=false;$("file").value="";current=null;});
$("json").addEventListener("click",()=>download(currentName.replace(/\.dan$/i,"")+".json",JSON.stringify(current.sections,null,2),"application/json"));
$("csv").addEventListener("click",()=>download(currentName.replace(/\.dan$/i,"")+".csv","\uFEFF"+toCsv(current),"text/csv;charset=utf-8"));
