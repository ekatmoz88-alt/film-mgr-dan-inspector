import test from "node:test";
import assert from "node:assert/strict";
import { parseDan, toRows, toCsv } from "../src/parser.js";

test("parses sections and key/value parameters", () => {
  const parsed = parseDan("[Main]\nSpace=1\n[Films]\nFilmsCount=1\nN1=1,5\nH1=20");
  assert.equal(parsed.sections.Main.Space, "1");
  assert.equal(parsed.sections.Films.N1, "1,5");
  assert.equal(parsed.filmCount, 1);
});
test("reports missing required sections", () => {
  const parsed = parseDan("[Other]\nX=1");
  assert.ok(parsed.issues.some(x => x.level === "error" && x.message.includes("[Main]")));
  assert.ok(parsed.issues.some(x => x.level === "error" && x.message.includes("[Films]")));
});
test("reports missing indexed film values", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=2\nN1=1\nH1=10");
  assert.ok(parsed.issues.some(x => x.message.includes("Films.N2")));
  assert.ok(parsed.issues.some(x => x.message.includes("Films.H2")));
});
test("preserves unknown sections and reports them", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=0\n[Custom]\nFlag=yes");
  assert.equal(parsed.sections.Custom.Flag, "yes");
  assert.ok(parsed.issues.some(x => x.level === "info" && x.message.includes("[Custom]")));
});
test("reports empty values and unexpected wavelength unit flag", () => {
  const parsed = parseDan("[Main]\nLambdamkm=4\n[Films]\nFilmsCount=0\nNote=");
  assert.ok(parsed.issues.some(x => x.message.includes("Lambdamkm")));
  assert.ok(parsed.issues.some(x => x.message.includes("Пустое значение")));
});
test("exports rows and CSV without losing decimal commas", () => {
  const parsed = parseDan("[Main]\n[Films]\nFilmsCount=1\nN1=1,52\nH1=42,7");
  assert.ok(toRows(parsed).some(x => x.key === "N1" && x.value === "1,52"));
  assert.match(toCsv(parsed), /1,52/);
});