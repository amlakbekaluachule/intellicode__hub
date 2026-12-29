import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeComplexity } from '../src/lsp/complexity.js';

function byName(result) {
  return Object.fromEntries(result.functions.map((f) => [f.name, f]));
}

test('a straight-line function has complexity 1', () => {
  const r = analyzeComplexity('a.js', 'function add(a, b) { return a + b; }');
  assert.equal(r.functions.length, 1);
  assert.equal(r.functions[0].complexity, 1);
  assert.equal(r.functions[0].rating, 'simple');
});

test('if, for, and && each add one decision point', () => {
  const code = `
function f(xs, flag) {
  let total = 0;
  for (const x of xs) {
    if (x > 0 && flag) total += x;
  }
  return total;
}`;
  const r = analyzeComplexity('a.js', code);
  assert.equal(byName(r).f.complexity, 4); // base + for + if + &&
  assert.equal(byName(r).f.decisions, 3);
});

test('ternary, ||, and while count; ?? and ?. do not', () => {
  const code = `
function g(a, b) {
  let x = a?.value ?? 0;
  while (x < 10 || b) {
    x = x > 5 ? x + 2 : x + 1;
  }
  return x;
}`;
  const r = analyzeComplexity('a.js', code);
  assert.equal(byName(r).g.complexity, 4); // base + while + || + ?:
});

test('switch cases count individually, default does not', () => {
  const code = `
function h(x) {
  switch (x) {
    case 1: return 'a';
    case 2: return 'b';
    case 3: return 'c';
    default: return 'z';
  }
}`;
  const r = analyzeComplexity('a.js', code);
  assert.equal(byName(r).h.complexity, 4);
});

test('catch counts as a decision point', () => {
  const code = `
function k() {
  try { risky(); } catch (e) { return -1; }
  return 0;
}`;
  const r = analyzeComplexity('a.js', code);
  assert.equal(byName(r).k.complexity, 2);
});

test('nested functions are rated on their own branches only', () => {
  const code = `
function outer(xs) {
  if (!xs) return 0;
  function inner(y) {
    if (y > 1) return 1;
    if (y > 2) return 2;
    return 0;
  }
  return inner(xs.length);
}`;
  const r = analyzeComplexity('a.js', code);
  assert.equal(byName(r).outer.complexity, 2); // its own single if
  assert.equal(byName(r).inner.complexity, 3); // its two ifs
});

test('methods and arrow functions get their own spans', () => {
  const code = `
class Calc {
  double(x) {
    if (x < 0) return -x;
    return x;
  }
}
const pick = (a, b) => {
  return a > b ? a : b;
};
items.forEach((it) => {
  if (it.ok) total += 1;
});`;
  const r = analyzeComplexity('a.js', code);
  const fns = byName(r);
  assert.equal(fns.double.complexity, 2);
  assert.equal(fns.double.kind, 'method');
  assert.equal(fns.pick.complexity, 2);
  assert.equal(fns['(anonymous)'].complexity, 2);
});

test('decision words inside strings and comments are not counted', () => {
  const code = `
function s() {
  const label = "if (x) for while case";
  // if (y) { while (z) {} }
  return label;
}`;
  const r = analyzeComplexity('a.js', code);
  assert.equal(byName(r).s.complexity, 1);
});

test('ratings follow the McCabe bands and the summary aggregates', () => {
  const branches = Array.from({ length: 11 }, (_, i) => `if (x === ${i}) return ${i};`).join('\n');
  const code = `function big(x) {\n${branches}\nreturn -1;\n}\nfunction small() { return 1; }`;
  const r = analyzeComplexity('a.js', code);
  const fns = byName(r);
  assert.equal(fns.big.complexity, 12);
  assert.equal(fns.big.rating, 'moderate');
  assert.equal(r.summary.max, 12);
  assert.equal(r.summary.functionCount, 2);
  assert.equal(r.summary.overThreshold, 1);
  assert.equal(r.summary.average, 6.5);
  // Functions are reported most complex first.
  assert.equal(r.functions[0].name, 'big');
});

test('top-level decision points are reported separately', () => {
  const code = `
if (process.env.X) { console.log('x'); }
function f() { return 1; }`;
  const r = analyzeComplexity('a.js', code);
  assert.equal(r.summary.topLevelDecisions, 1);
  assert.equal(byName(r).f.complexity, 1);
});
