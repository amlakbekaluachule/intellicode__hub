// Tests for the pure helpers in runner.js (value formatting, deep
// equality, serialisation round-trips). The browser-only sandbox APIs
// (run / judge / evalExpression) need a DOM, so here they are only
// checked for shape and for failing gracefully outside a browser.
//
// Run either way:
//   node --test docs/runner.test.mjs
//   node docs/runner.test.mjs        (node:test auto-runs)

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  ICHRunner,
  formatValue,
  deepEqual,
  serializeValue,
  deserializeValue,
  formatError,
  previewValue,
} = require("./runner.js");

/* ── formatValue: primitives ── */

test("formatValue handles special primitives", () => {
  assert.equal(formatValue(undefined), "undefined");
  assert.equal(formatValue(null), "null");
  assert.equal(formatValue(NaN), "NaN");
  assert.equal(formatValue(Infinity), "Infinity");
  assert.equal(formatValue(-Infinity), "-Infinity");
  assert.equal(formatValue(-0), "-0");
  assert.equal(formatValue(42), "42");
  assert.equal(formatValue(true), "true");
  assert.equal(formatValue(10n), "10n");
  assert.equal(formatValue("hi"), '"hi"');
  assert.equal(formatValue(Symbol("x")), "Symbol(x)");
});

test("formatValue quotes strings inside structures, formats nested values", () => {
  assert.equal(
    formatValue({ name: "ada", scores: [1, 2, { ok: true }], missing: undefined }),
    '{ name: "ada", scores: [ 1, 2, { ok: true } ], missing: undefined }',
  );
  assert.equal(formatValue([1, "two", null, NaN]), '[ 1, "two", null, NaN ]');
  assert.equal(formatValue({}), "{}");
  assert.equal(formatValue([]), "[]");
  assert.equal(formatValue({ "not an ident": 1 }), '{ "not an ident": 1 }');
});

test("formatValue marks circular refs and survives repeated refs", () => {
  const obj = { a: 1 };
  obj.self = obj;
  assert.equal(formatValue(obj), "{ a: 1, self: [Circular] }");
  const shared = { x: 1 };
  // Same object twice, but not circular: printed in full both times.
  assert.equal(formatValue([shared, shared]), "[ { x: 1 }, { x: 1 } ]");
  const arr = [1];
  arr.push(arr);
  assert.equal(formatValue(arr), "[ 1, [Circular] ]");
});

test("formatValue handles functions, errors, dates, maps and sets", () => {
  function add(a, b) { return a + b; }
  assert.equal(formatValue(add), "[Function: add]");
  assert.equal(formatValue(new TypeError("boom")), "TypeError: boom");
  assert.equal(formatValue(new Date("2026-01-02T03:04:05.000Z")), "2026-01-02T03:04:05.000Z");
  assert.equal(formatValue(/ab+c/gi), "/ab+c/gi");
  assert.equal(formatValue(new Map([["k", 1]])), 'Map(1) { "k" => 1 }');
  assert.equal(formatValue(new Set([1, 2])), "Set(2) { 1, 2 }");
  assert.equal(formatValue(class Widget {}), "[class Widget]");
});

test("formatValue caps depth instead of exploding", () => {
  const deep = { a: { b: { c: { d: { e: { f: 1 } } } } } };
  assert.match(formatValue(deep), /\[Object\]/);
});

test("formatError and previewValue", () => {
  assert.equal(formatError(new RangeError("nope")), "RangeError: nope");
  assert.equal(formatError("plain"), "plain");
  assert.equal(previewValue(42), "42");
  assert.match(previewValue(function myFn() {}), /^function myFn/);
  assert.ok(previewValue("x".repeat(200)).length <= 60);
});

/* ── deepEqual ── */

test("deepEqual compares nested structures regardless of key order", () => {
  assert.ok(deepEqual({ a: 1, b: [1, { c: "x" }] }, { b: [1, { c: "x" }], a: 1 }));
  assert.ok(deepEqual([1, [2, [3]]], [1, [2, [3]]]));
  assert.ok(!deepEqual({ a: 1 }, { a: 1, b: 2 }));
  assert.ok(!deepEqual([1, 2], [1, 2, 3]));
  assert.ok(!deepEqual({ a: 1 }, { a: "1" }));
  assert.ok(!deepEqual(null, {}));
  assert.ok(!deepEqual([1], { 0: 1 }));
});

test("deepEqual treats NaN as equal to NaN, everywhere", () => {
  assert.ok(deepEqual(NaN, NaN));
  assert.ok(deepEqual({ v: [NaN] }, { v: [NaN] }));
  assert.ok(!deepEqual(NaN, 0));
  assert.ok(deepEqual(undefined, undefined));
  assert.ok(!deepEqual(undefined, null));
});

test("deepEqual handles Dates, RegExps, Maps and Sets by value", () => {
  assert.ok(deepEqual(new Date(1000), new Date(1000)));
  assert.ok(!deepEqual(new Date(1000), new Date(2000)));
  assert.ok(deepEqual(/ab/gi, /ab/gi));
  assert.ok(!deepEqual(/ab/g, /ab/i));
  assert.ok(deepEqual(new Map([["a", [1]]]), new Map([["a", [1]]])));
  assert.ok(!deepEqual(new Map([["a", 1]]), new Map([["a", 2]])));
  assert.ok(deepEqual(new Set([1, { x: 2 }]), new Set([{ x: 2 }, 1])));
  assert.ok(!deepEqual(new Set([1, 2]), new Set([1, 3])));
});

/* ── serialize / deserialize round-trips ── */

test("serialize round-trip preserves values JSON would lose", () => {
  const round = (v) => deserializeValue(serializeValue(v));
  assert.equal(round(42), 42);
  assert.equal(round("text"), "text");
  assert.ok(Number.isNaN(round(NaN)));
  assert.equal(round(Infinity), Infinity);
  assert.equal(round(-Infinity), -Infinity);
  assert.ok(Object.is(round(-0), -0));
  assert.equal(round(123n), 123n);
  assert.equal(round(undefined), undefined);
  assert.deepEqual(round({ a: undefined, b: [1, undefined, NaN] }), { a: undefined, b: [1, undefined, NaN] });
  assert.deepEqual(round([1, { two: [3] }]), [1, { two: [3] }]);
  assert.ok(round(new Date(5000)) instanceof Date);
  assert.equal(round(new Date(5000)).getTime(), 5000);
  assert.deepEqual(round(/x+y/m), /x+y/m);
  assert.ok(deepEqual(round(new Map([["k", { v: 1 }]])), new Map([["k", { v: 1 }]])));
  assert.ok(deepEqual(round(new Set([1, 2])), new Set([1, 2])));
});

test("serialize marks circular refs instead of throwing", () => {
  const obj = { a: 1 };
  obj.self = obj;
  assert.deepEqual(deserializeValue(serializeValue(obj)), { a: 1, self: "[Circular]" });
  assert.equal(deserializeValue(serializeValue(() => 1)), "[Function: anonymous]");
  assert.equal(deserializeValue(null), null);
});

/* ── ICHRunner shape / non-browser behaviour ── */

test("ICHRunner exposes the required API", () => {
  assert.equal(typeof ICHRunner.run, "function");
  assert.equal(typeof ICHRunner.judge, "function");
  assert.equal(typeof ICHRunner.evalExpression, "function");
  assert.equal(globalThis.ICHRunner, ICHRunner);
});

test("run() outside a browser resolves with an error, never throws", async () => {
  const result = await ICHRunner.run("console.log(1)");
  assert.deepEqual(result.logs, []);
  assert.match(result.error, /browser DOM/);
  assert.equal(result.resultText, null);
  assert.deepEqual(result.globals, {});
  const judged = await ICHRunner.judge("function f() { return 1; }", [
    { name: "f", call: "f()", expected: 1 },
  ]);
  assert.equal(judged.total, 1);
  assert.equal(judged.passed, 0);
  assert.equal(judged.score, 0);
  assert.equal(judged.results[0].pass, false);
});
