const knownSections = ["Main", "Films", "Modes", "AngleParams"];

export function decodeDanBuffer(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), encoding: "UTF-8" };
  } catch {
    return { text: new TextDecoder("windows-1251").decode(bytes), encoding: "Windows-1251" };
  }
}

export function parseDan(text) {
  const sections = {};
  let current = null;
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);

  lines.forEach(raw => {
    const line = raw.trim();
    if (!line || line.startsWith(";") || line.startsWith("#")) return;

    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) {
      current = header[1].trim();
      sections[current] ??= {};
      return;
    }

    const pair = line.match(/^([^=]+?)\s*=\s*(.*)$/);
    if (pair && current) sections[current][pair[1].trim()] = pair[2].trim();
  });

  const issues = [];
  for (const required of ["Main", "Films"]) {
    if (!sections[required]) issues.push({ level: "error", message: "Отсутствует обязательная секция [" + required + "]." });
  }

  sections.Main ??= {};
  sections.Films ??= {};
  const countRaw = sections.Films.FilmsCount;
  const count = countRaw === undefined ? NaN : Number(countRaw.replace(",", "."));

  if (!Number.isInteger(count) || count < 0) {
    issues.push({ level: "error", message: "Films.FilmsCount отсутствует или не является целым неотрицательным числом." });
  } else {
    const equivalentRaw = sections.Films.Equivalent;
    const equivalent = equivalentRaw === undefined ? null : Number(equivalentRaw.replace(",", "."));
    if (equivalentRaw !== undefined && ![0, 1].includes(equivalent)) {
      issues.push({ level: "warning", message: "Films.Equivalent: обнаружено значение вне наблюдаемого диапазона 0 или 1." });
    }
    for (let i = 1; i <= count; i++) {
      if (equivalent === 1 && sections.Films["N" + i] === undefined) {
        issues.push({ level: "warning", message: "Не найден параметр Films.N" + i + " при Equivalent=1." });
      }
      if (sections.Films["H" + i] === undefined) {
        issues.push({ level: "warning", message: "Не найден параметр Films.H" + i + "." });
      }
    }
  }

  for (const [section, values] of Object.entries(sections)) {
    for (const [key, value] of Object.entries(values)) {
      if (value !== "") continue;
      if (section === "Main" && key === "Comment") {
        issues.push({ level: "info", message: "Пустой комментарий [Main] Comment — оставлен без значения." });
      } else {
        issues.push({ level: "warning", message: "Пустое значение: [" + section + "] " + key + "." });
      }
    }
  }

  if (sections.Main.Lambdamkm !== undefined && !["0", "1"].includes(sections.Main.Lambdamkm.trim())) {
    issues.push({ level: "warning", message: "Main.Lambdamkm: ожидается 0 или 1; единица измерения не определена." });
  }

  for (const name of Object.keys(sections)) {
    if (!knownSections.includes(name)) {
      issues.push({ level: "info", message: "Неизвестная секция [" + name + "] — сохранена без интерпретации." });
    }
  }

  return { sections, issues, lineCount: lines.length, filmCount: Number.isFinite(count) ? count : null };
}

// Extract only plain numeric keys from [Reper]. Companion fields such as
// "2.000_Weight" are deliberately excluded because their meaning differs.
export function getReperPoints(parsed) {
  const reper = parsed?.sections?.Reper;
  if (!reper) return [];
  return Object.entries(reper)
    .filter(([key]) => /^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(key.trim()))
    .map(([key, value]) => ({
      x: Number(key.trim().replace(",", ".")),
      y: Number(String(value).trim().replace(",", "."))
    }))
    .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y))
    .sort((a, b) => a.x - b.x);
}

export function toRows(parsed) {
  return Object.entries(parsed.sections).flatMap(([section, values]) =>
    Object.entries(values).map(([key, value]) => ({ section, key, value }))
  );
}

export function toCsv(parsed) {
  const q = value => '"' + String(value).replaceAll('"', '""') + '"';
  return [
    "section,key,value",
    ...toRows(parsed).map(row => [row.section, row.key, row.value].map(q).join(","))
  ].join("\r\n");
}

// Build a display-only layer summary from the indexed fields already present.
// Values remain text: no units, conversions, or physical meaning are inferred.
export function getFilmLayers(parsed) {
  const films = parsed?.sections?.Films ?? {};
  const count = parsed?.filmCount;
  if (!Number.isInteger(count) || count < 0) return [];
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1;
    return {
      number,
      material: films["Material" + number] ?? null,
      thickness: films["H" + number] ?? null
    };
  });
}
