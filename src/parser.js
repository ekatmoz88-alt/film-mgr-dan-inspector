const knownSections = ["Main", "Films", "Modes", "AngleParams"];
export function parseDan(text) {
  const sections = {}; let current = null; const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = raw.trim(); if (!line || line.startsWith(";") || line.startsWith("#")) return;
    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) { current = header[1].trim(); sections[current] ??= {}; return; }
    const pair = line.match(/^([^=]+?)\s*=\s*(.*)$/);
    if (pair && current) { const key = pair[1].trim(); sections[current][key] = pair[2].trim(); }
  });
  const issues = [];
  for (const required of ["Main", "Films"]) if (!sections[required]) issues.push({level:"error",message:`Отсутствует обязательная секция [${required}].`});
  if (!sections.Main) sections.Main = {};
  if (!sections.Films) sections.Films = {};
  const countRaw = sections.Films.FilmsCount;
  const count = countRaw === undefined ? NaN : Number(countRaw.replace(",", "."));
  if (!Number.isInteger(count) || count < 0) issues.push({level:"error",message:"Films.FilmsCount отсутствует или не является целым неотрицательным числом."});
  else {
    for (let i=1;i<=count;i++) {
      if (sections.Films[`N${i}`] === undefined) issues.push({level:"warning",message:`Не найден параметр Films.N${i}.`});
      if (sections.Films[`H${i}`] === undefined) issues.push({level:"warning",message:`Не найден параметр Films.H${i}.`});
    }
  }
  for (const [section, values] of Object.entries(sections)) for (const [key,value] of Object.entries(values)) {
    if (value === "") issues.push({level:"warning",message:`Пустое значение: [${section}] ${key}.`});
  }
  if (sections.Main.Lambdamkm !== undefined && !["0","1"].includes(sections.Main.Lambdamkm.trim())) issues.push({level:"warning",message:"Main.Lambdamkm: ожидается 0 или 1; единица измерения не определена."});
  for (const name of Object.keys(sections)) if (!knownSections.includes(name)) issues.push({level:"info",message:`Неизвестная секция [${name}] — сохранена без интерпретации.`});
  return {sections, issues, lineCount:lines.length, filmCount:Number.isFinite(count)?count:null};
}
export function toRows(parsed) {
  return Object.entries(parsed.sections).flatMap(([section, values]) => Object.entries(values).map(([key,value])=>({section,key,value})));
}
export function toCsv(parsed) {
  const q = value => '"' + String(value).replaceAll('"','""') + '"';
  return ["section,key,value", ...toRows(parsed).map(r=>[r.section,r.key,r.value].map(q).join(","))].join("\r\n");
}