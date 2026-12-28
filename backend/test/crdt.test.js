import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SequenceCRDT } from '../src/collab/crdt.js';

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deliverInRandomOrder(replica, ops, rand) {
  // Deliver respecting causality: an insert's parent must arrive first.
  const pending = [...ops];
  let guard = pending.length * pending.length + 10;
  while (pending.length && guard-- > 0) {
    const i = Math.floor(rand() * pending.length);
    const op = pending[i];
    try {
      replica.apply(op);
      pending.splice(i, 1);
    } catch (e) {
      if (!/not yet known/.test(e.message)) throw e;
      pending.push(pending.splice(i, 1)[0]); // retry later
    }
  }
  assert.equal(pending.length, 0, 'all ops delivered');
}

test('single replica insert/delete round trip', () => {
  const doc = new SequenceCRDT('A');
  doc.insert(0, 'hello');
  assert.equal(doc.toString(), 'hello');
  doc.insert(5, ' world');
  assert.equal(doc.toString(), 'hello world');
  doc.delete(5, 6);
  assert.equal(doc.toString(), 'hello');
  doc.insert(0, '>> ');
  assert.equal(doc.toString(), '>> hello');
  assert.equal(doc.length, 8);
});

test('concurrent inserts at the same position converge', () => {
  const a = new SequenceCRDT('A');
  const b = new SequenceCRDT('B');
  const base = a.insert(0, 'the cat');
  for (const op of base) b.apply(op);
  // Both append a different word at the end, concurrently.
  const opsA = a.insert(7, ' sat');
  const opsB = b.insert(7, ' ran');
  for (const op of opsB) a.apply(op);
  for (const op of opsA) b.apply(op);
  assert.equal(a.toString(), b.toString());
  assert.ok(a.toString().startsWith('the cat'));
  assert.equal(a.length, 15);
});

test('three replicas, random delivery order, identical result', () => {
  const rand = mulberry32(42);
  const sites = ['A', 'B', 'C'].map(id => new SequenceCRDT(id));
  const allOps = [];
  // Each site types a sentence, in pieces, "simultaneously".
  const pieces = [['alpha ', 'beta '], ['gamma ', 'delta '], ['epsilon ', 'zeta ']];
  sites.forEach((site, i) => {
    let pos = 0;
    for (const piece of pieces[i]) {
      const ops = site.insert(pos, piece);
      pos += piece.length;
      allOps.push(...ops);
    }
  });
  // Every site (including originators, exercising idempotence) receives
  // every op in an independent random order.
  for (const site of sites) deliverInRandomOrder(site, allOps, rand);
  const texts = sites.map(s => s.toString());
  assert.equal(texts[0], texts[1]);
  assert.equal(texts[1], texts[2]);
  assert.equal(texts[0].length, 'alpha beta gamma delta epsilon zeta '.length);
  for (const word of ['alpha', 'gamma', 'epsilon', 'zeta']) {
    assert.ok(texts[0].includes(word), 'contains ' + word);
  }
});

test('concurrent delete and insert anchored to the deleted char', () => {
  const a = new SequenceCRDT('A');
  const b = new SequenceCRDT('B');
  for (const op of a.insert(0, 'abc')) b.apply(op);
  const del = a.delete(1, 1);            // A deletes 'b'
  const ins = b.insert(2, 'X');          // B inserts after 'b' concurrently
  for (const op of ins) a.apply(op);
  for (const op of del) b.apply(op);
  assert.equal(a.toString(), b.toString());
  // 'b' is tombstoned; its two children are ordered by id descending
  // (RGA sibling rule): 'c' [3,A] precedes 'X' [1,B]. The guarantee the
  // CRDT makes is convergence, and both replicas agree on 'acX'.
  assert.equal(a.toString(), 'acX');
});

test('duplicate delivery is a no-op', () => {
  const a = new SequenceCRDT('A');
  const b = new SequenceCRDT('B');
  const ops = a.insert(0, 'repeat');
  for (const op of ops) { b.apply(op); b.apply(op); }
  assert.equal(b.toString(), 'repeat');
});

test('snapshot restores an identical document for a late joiner', () => {
  const a = new SequenceCRDT('A');
  a.insert(0, 'shared notes');
  a.delete(0, 7);
  a.insert(0, 'meeting ');
  const late = SequenceCRDT.fromSnapshot('D', a.snapshot());
  assert.equal(late.toString(), a.toString());
  // And the late joiner can keep editing convergently.
  const ops = late.insert(late.length, '!');
  for (const op of ops) a.apply(op);
  assert.equal(a.toString(), late.toString());
});
