import {parseDan,toRows,toCsv} from "./parser.js";
const $ = id => document.getElementById(id); let current = null; let currentName = "";
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function download(name, content, type) { const a=document.createElement("a"); const url=URL.createObjectURL(new Blob([content],{type})); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url); }
async function openFile(file) {
  const buffer=await file.arrayBuffer(); let text, encoding="UTF-8";
  try { text=new TextDecoder("utf-8",{fatal:true}).decode(buffer); } catch { text=new TextDecoder("windows-1251").decode(buffer); encoding="Windows-1251"; }
  current=parseDan(text); currentName=file.name; $("filename").textContent=file.name; $("encoding").textContent=encoding+" · "+current.lineCount+" строк";
  $("source").textContent=text; $("workspace").hidden=false; $("drop").hidden=true;
  const error=current.issues.filter(x=>x.level==="error").length, warn=current.issues.filter(x=>x.level==="warning").length;
  $("stats").innerHTML=[["Секций",Object.keys(current.sections).length],["Слоёв",current.filmCount??"—"],["Замечаний",current.issues.length]].map(([k,v])=>`<div class="stat"><small>${k}</small><strong>${v}</strong></div>`).join("");
  $("status").textContent=error?"Есть ошибки":warn?"Есть предупреждения":"Структура без замечаний"; $("status").className="status "+(error?"bad":warn?"warn":"good");
  $("issues").innerHTML=current.issues.length?current.issues.map(x=>`<div class="issue ${x.level}"><b>${x.level==="error"?"ОШИБКА":x.level==="warning"?"ПРЕДУПРЕЖДЕНИЕ":"ИНФО"}</b><span>${esc(x.message)}</span></div>`).join(""):'<p class="clean">Структурных замечаний не найдено.</p>';
  $("sections").innerHTML=Object.entries(current.sections).map(([name,values])=>`<details open><summary>[${esc(name)}] <span>${Object.keys(values).length} параметров</span></summary><div class="kv">${Object.entries(values).map(([k,v])=>`<div><code>${esc(k)}</code><span>${esc(v)}</span></div>`).join("")}</div></details>`).join("");
}
$("file").addEventListener("change",e=>{if(e.target.files[0])openFile(e.target.files[0]);});
$("drop").addEventListener("dragover",e=>{e.preventDefault();$("drop").classList.add("over");});
$("drop").addEventListener("dragleave",()=> $("drop").classList.remove("over"));
$("drop").addEventListener("drop",e=>{e.preventDefault();$("drop").classList.remove("over");const f=e.dataTransfer.files[0];if(f)openFile(f);});
$("reset").addEventListener("click",()=>{$("workspace").hidden=true;$("drop").hidden=false;$("file").value="";current=null;});
$("json").addEventListener("click",()=>download(currentName.replace(/\.dan$/i,"")+".json",JSON.stringify(current.sections,null,2),"application/json"));
$("csv").addEventListener("click",()=>download(currentName.replace(/\.dan$/i,"")+".csv","\uFEFF"+toCsv(current),"text/csv;charset=utf-8"));