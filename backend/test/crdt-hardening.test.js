import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SequenceCRDT } from '../src/collab/crdt.js';

// Op/position validation: an out-of-range insert used to fall back to
// a null parent and silently splice text at the START of the document,
// and a multi-character ch was accepted as a single node, corrupting
// the length invariant. Malformed input now throws and changes nothing.

test('insert past the end throws instead of landing at the start', () => {
  const doc = new SequenceCRDT('A');
  doc.insert(0, 'hi');
  assert.throws(() => doc.insert(99, 'X'), RangeError);
  assert.throws(() => doc.insert(-1, 'X'), RangeError);
  assert.equal(doc.toString(), 'hi');
  // Inserting exactly at the end is the legal append.
  doc.insert(2, '!');
  assert.equal(doc.toString(), 'hi!');
});

test('insert validates position and text types', () => {
  const doc = new SequenceCRDT('A');
  assert.throws(() => doc.insert(0.5, 'x'), TypeError);
  assert.throws(() => doc.insert(0, 42), TypeError);
  assert.throws(() => doc.insert(0, null), TypeError);
  assert.equal(doc.toString(), '');
});

test('delete validates its range and count', () => {
  const doc = new SequenceCRDT('A');
  doc.insert(0, 'abc');
  assert.throws(() => doc.delete(4, 1), RangeError);
  assert.throws(() => doc.delete(-1, 1), RangeError);
  assert.throws(() => doc.delete(0, -1), RangeError);
  assert.throws(() => doc.delete(0, 1.5), TypeError);
  assert.equal(doc.toString(), 'abc');
  // A count that overruns the end deletes what exists (documented).
  doc.delete(1, 99);
  assert.equal(doc.toString(), 'a');
});

test('an insert op with a multi-character ch is rejected atomically', () => {
  const doc = new SequenceCRDT('B');
  assert.throws(
    () => doc.apply({ type: 'insert', id: [1, 'A'], parent: null, ch: 'TOOLONG' }),
    TypeError,
  );
  assert.throws(
    () => doc.apply({ type: 'insert', id: [1, 'A'], parent: null, ch: '' }),
    TypeError,
  );
  assert.equal(doc.toString(), '');
  assert.equal(doc.length, 0);
});

test('malformed ops are rejected with TypeError', () => {
  const doc = new SequenceCRDT('B');
  assert.throws(() => doc.apply(null), TypeError);
  assert.throws(() => doc.apply({ type: 'insert', id: 'not-an-id', parent: null, ch: 'x' }), TypeError);
  assert.throws(() => doc.apply({ type: 'insert', id: [1, 'A'], parent: [1], ch: 'x' }), TypeError);
  assert.throws(() => doc.apply({ type: 'delete', id: [1.5, 'A'] }), TypeError);
  assert.throws(() => doc.apply({ type: 'bogus', id: [1, 'A'] }), /unknown op type/);
});

test('astral characters are single nodes (code-point accounting)', () => {
  const doc = new SequenceCRDT('A');
  const ops = doc.insert(0, 'a💡b');
  assert.equal(doc.toString(), 'a💡b');
  assert.equal(doc.length, 3);
  assert.equal(ops.length, 3, 'one op per code point, not per UTF-16 unit');
  const peer = new SequenceCRDT('B');
  for (const op of ops) peer.apply(op);
  assert.equal(peer.toString(), 'a💡b');
  assert.equal(peer.length, 3);
});

test('fromSnapshot rejects a malformed snapshot', () => {
  assert.throws(() => SequenceCRDT.fromSnapshot('A', null), TypeError);
  assert.throws(() => SequenceCRDT.fromSnapshot('A', { nodes: 'nope' }), TypeError);
});
