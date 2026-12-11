import test from "node:test";
import assert from "node:assert/strict";
import { parseDan, toRows, toCsv, decodeDanBuffer, getReperPoints, getFilmLayers } from "../src/parser.js";

test("parses sections and key/value parameters", () => {
  const parsed = parseDan("[Main]\nSpace=1\n[Films]\nFilmsCount=1\nEquivalent=1\nN1=1,5\nH1=20");
  assert.equal(parsed.sections.Main.Space, "1");
  assert.equal(parsed.sections.Films.N1, "1,5");
  assert.equal(parsed.filmCount, 1);
});

test("reports missing required sections", () => {
  const parsed = parseDan("[Other]\nX=1");
  assert.ok(parsed.issues.some(x => x.level === "error" && x.message.includes("[Main]")));
  assert.ok(parsed.issues.some(x => x.level === "error" && x.message.includes("[Films]")));
});

test("checks refractive-index values only when Equivalent=1", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=2\nEquivalent=0\nH1=10\nH2=20");
  assert.ok(!parsed.issues.some(x => x.message.includes("Films.N")));
  assert.ok(!parsed.issues.some(x => x.message.includes("Films.H")));
});

test("requires indexed refractive-index values when Equivalent=1", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=2\nEquivalent=1\nN1=1\nH1=10");
  assert.ok(parsed.issues.some(x => x.message.includes("Films.N2")));
  assert.ok(parsed.issues.some(x => x.message.includes("Films.H2")));
});

test("reports missing thickness values regardless of Equivalent", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=1\nEquivalent=0");
  assert.ok(parsed.issues.some(x => x.message.includes("Films.H1")));
});

test("preserves unknown sections and reports them", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=0\n[Custom]\nFlag=yes");
  assert.equal(parsed.sections.Custom.Flag, "yes");
  assert.ok(parsed.issues.some(x => x.level === "info" && x.message.includes("[Custom]")));
});

test("treats an empty Main.Comment as informational", () => {
  const parsed = parseDan("[Main]\nComment=\n[Films]\nFilmsCount=0\nEquivalent=0");
  assert.ok(parsed.issues.some(x => x.level === "info" && x.message.includes("Comment")));
  assert.ok(!parsed.issues.some(x => x.level === "warning" && x.message.includes("Comment")));
});

test("reports other empty values and unexpected wavelength unit flag", () => {
  const parsed = parseDan("[Main]\nLambdamkm=4\n[Films]\nFilmsCount=0\nNote=");
  assert.ok(parsed.issues.some(x => x.message.includes("Lambdamkm")));
  assert.ok(parsed.issues.some(x => x.level === "warning" && x.message.includes("Пустое значение")));
});

test("preserves unknown section parameters and decimal commas in exports", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=1\nEquivalent=1\nN1=1,52\nH1=42,7\n[Reper]\n2.000=50");
  assert.ok(toRows(parsed).some(x => x.key === "N1" && x.value === "1,52"));
  assert.ok(toRows(parsed).some(x => x.section === "Reper" && x.key === "2.000"));
  assert.match(toCsv(parsed), /1,52/);
});

test("extracts sorted numeric Reper pairs and ignores companion fields", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=0\n[Reper]\n4,0=25,5\n2.0=10\n2.0_Weight=1\ninvalid=9");
  assert.deepEqual(getReperPoints(parsed), [{ x: 2, y: 10 }, { x: 4, y: 25.5 }]);
});

test("returns no chart points when Reper is absent or has no numeric pairs", () => {
  assert.deepEqual(getReperPoints(parseDan("[Main]\n[Films]\nFilmsCount=0")), []);
  assert.deepEqual(getReperPoints(parseDan("[Main]\n[Films]\nFilmsCount=0\n[Reper]\n2.0_Weight=1")), []);
});

test("regression: five-layer results file with Equivalent=0 and 200 Reper parameters", () => {
  const reper = Array.from({ length: 100 }, (_, i) => {
    const value = (2 + i * (6 / 99)).toFixed(3);
    return value + "=50\n" + value + "_Weight=1";
  }).join("\n");
  const source = [
    "[Main]",
    "Space=Воздух",
    "Block=CaF2 1 мм 0.3-15vrv",
    "LambdaMain=1",
    "LambdaB=2",
    "LambdaE=8",
    "Lambdamkm=1",
    "SpectrPoints=100",
    "Comment=",
    "[Films]",
    "FilmsCount=5",
    "Equivalent=0",
    "Optical_Thickness=1",
    "Material1=PbF2",
    "H1=3.55699450151346",
    "Material2=Селенид цинка",
    "H2=2.00649230601417",
    "Material3=NaF-пленка",
    "H3=0.409557441788915",
    "Material4=Te",
    "H4=2.67210767247461",
    "Material5=Воздух",
    "H5=5",
    "[Modes]",
    "CalcSpectr=0",
    "NormalAngle=1",
    "OptMirror=1",
    "VarH=100",
    "VarN=10",
    "MinVarN=1.2",
    "MaxVarN=5",
    "MinVarH=0.05",
    "MaxVarH=5",
    "[Reper]",
    reper,
    "[AngleParams]",
    "Angle=45",
    "Sigma=45",
    "PolType=4"
  ].join("\n");

  const parsed = parseDan(source);
  assert.equal(Object.keys(parsed.sections).length, 5);
  assert.equal(parsed.filmCount, 5);
  assert.equal(Object.keys(parsed.sections.Reper).length, 200);
  assert.equal(parsed.sections.Films.H5, "5");
  assert.ok(!parsed.issues.some(x => x.level === "error" || x.level === "warning"));
  assert.equal(parsed.issues.filter(x => x.level === "info").length, 2);
  assert.ok(toRows(parsed).some(x => x.section === "Reper" && x.key === "8.000_Weight"));
  assert.match(toCsv(parsed), /"Reper","8\.000_Weight","1"/);
});

test("decodes UTF-8 input without changing its text", () => {
  const bytes = new TextEncoder().encode("[Main]\nSpace=Воздух");
  const decoded = decodeDanBuffer(bytes);
  assert.equal(decoded.encoding, "UTF-8");
  assert.equal(decoded.text, "[Main]\nSpace=Воздух");
});

test("decodes Windows-1251 input and reports the detected encoding", () => {
  const bytes = new Uint8Array([0x5B, 0x4D, 0x61, 0x69, 0x6E, 0x5D, 0x0A, 0x53, 0x70, 0x61, 0x63, 0x65, 0x3D, 0xC2, 0xEE, 0xE7, 0xE4, 0xF3, 0xF5]);
  const decoded = decodeDanBuffer(bytes);
  assert.equal(decoded.encoding, "Windows-1251");
  assert.equal(decoded.text, "[Main]\nSpace=Воздух");
});


test("builds a display-only layer summary from MaterialN and HN fields", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=2\nEquivalent=0\nMaterial1=PbF2\nH1=3,556\nMaterial2=Воздух\nH2=5");
  assert.deepEqual(getFilmLayers(parsed), [
    { number: 1, material: "PbF2", thickness: "3,556" },
    { number: 2, material: "Воздух", thickness: "5" }
  ]);
});

test("keeps missing layer fields visible instead of inventing values", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=1\nEquivalent=0");
  assert.deepEqual(getFilmLayers(parsed), [{ number: 1, material: null, thickness: null }]);
});
