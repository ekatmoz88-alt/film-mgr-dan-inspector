import test from "node:test";
import assert from "node:assert/strict";
import { parseDan, toRows, toCsv } from "../src/parser.js";

test("parses sections and key/value parameters", () => {
  const parsed = parseDan("[Main]\\nSpace=1\\n[Films]\\nFilmsCount=1\\nEquivalent=1\\nN1=1,5\\nH1=20");
  assert.equal(parsed.sections.Main.Space, "1");
  assert.equal(parsed.sections.Films.N1, "1,5");
  assert.equal(parsed.filmCount, 1);
});

test("reports missing required sections", () => {
  const parsed = parseDan("[Other]\\nX=1");
  assert.ok(parsed.issues.some(x => x.level === "error" && x.message.includes("[Main]")));
  assert.ok(parsed.issues.some(x => x.level === "error" && x.message.includes("[Films]")));
});

test("checks refractive-index values only when Equivalent=1", () => {
  const parsed = parseDan("[Main]\\n[Films]\\nFilmsCount=2\\nEquivalent=0\\nH1=10\\nH2=20");
  assert.ok(!parsed.issues.some(x => x.message.includes("Films.N")));
  assert.ok(!parsed.issues.some(x => x.message.includes("Films.H")));
});

test("requires indexed refractive-index values when Equivalent=1", () => {
  const parsed = parseDan("[Main]\\n[Films]\\nFilmsCount=2\\nEquivalent=1\\nN1=1\\nH1=10");
  assert.ok(parsed.issues.some(x => x.message.includes("Films.N2")));
  assert.ok(parsed.issues.some(x => x.message.includes("Films.H2")));
});

test("reports missing thickness values regardless of Equivalent", () => {
  const parsed = parseDan("[Main]\\n[Films]\\nFilmsCount=1\\nEquivalent=0");
  assert.ok(parsed.issues.some(x => x.message.includes("Films.H1")));
});

test("preserves unknown sections and reports them", () => {
  const parsed = parseDan("[Main]\\n[Films]\\nFilmsCount=0\\n[Custom]\\nFlag=yes");
  assert.equal(parsed.sections.Custom.Flag, "yes");
  assert.ok(parsed.issues.some(x => x.level === "info" && x.message.includes("[Custom]")));
});

test("treats an empty Main.Comment as informational", () => {
  const parsed = parseDan("[Main]\\nComment=\\n[Films]\\nFilmsCount=0\\nEquivalent=0");
  assert.ok(parsed.issues.some(x => x.level === "info" && x.message.includes("Comment")));
  assert.ok(!parsed.issues.some(x => x.level === "warning" && x.message.includes("Comment")));
});

test("reports other empty values and unexpected wavelength unit flag", () => {
  const parsed = parseDan("[Main]\\nLambdamkm=4\\n[Films]\\nFilmsCount=0\\nNote=");
  assert.ok(parsed.issues.some(x => x.message.includes("Lambdamkm")));
  assert.ok(parsed.issues.some(x => x.level === "warning" && x.message.includes("Пустое значение")));
});

test("preserves unknown section parameters and decimal commas in exports", () => {
  const parsed = parseDan("[Main]\\n[Films]\\nFilmsCount=1\\nEquivalent=1\\nN1=1,52\\nH1=42,7\\n[Reper]\\n2.000=50");
  assert.ok(toRows(parsed).some(x => x.key === "N1" && x.value === "1,52"));
  assert.ok(toRows(parsed).some(x => x.section === "Reper" && x.key === "2.000"));
  assert.match(toCsv(parsed), /1,52/);
});
