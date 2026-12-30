/**
 * crdt.js — a sequence CRDT (RGA-style) for collaborative text editing.
 *
 * Model: every character ever inserted is a node in a tree. A node's
 * parent is the character it was inserted after (null = start of the
 * document). The visible document is the pre-order traversal of that
 * tree where each node's children are ordered by id DESCENDING — the
 * RGA rule. Because the tree and the ordering rule depend only on the
 * set of operations (never on delivery order), every replica that has
 * seen the same ops converges to the identical document.
 *
 * Deletes are tombstones: the node stays in the tree so inserts anchored
 * to it still land in the right place; it just renders as nothing.
 *
 * Ids are [counter, siteId] pairs, globally unique and totally ordered.
 * Operations are plain JSON and travel over any transport unchanged.
 *
 *   insert op: { type:'insert', id:[n, site], parent:[n, site]|null, ch }
 *   delete op: { type:'delete', id:[n, site] }
 *
 * Ops and local edits are validated before they touch the tree: an
 * insert position outside [0, length] used to fall back to a null
 * parent and silently splice the text at the *start* of the document,
 * and a multi-character `ch` was accepted as one node, corrupting the
 * length invariant (one node rendering as many characters). Malformed
 * ops now throw TypeError/RangeError and leave the document untouched.
 */

function compareIds(a, b) {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] === b[1]) return 0;
  return a[1] < b[1] ? -1 : 1;
}

function idKey(id) { return id[0] + '@' + id[1]; }
const ROOT = '__root__';

function isValidId(id) {
  return Array.isArray(id) && id.length === 2
    && Number.isInteger(id[0]) && id[0] >= 0
    && typeof id[1] === 'string' && id[1].length > 0;
}

function assertPosition(doc, pos) {
  if (!Number.isInteger(pos)) throw new TypeError('position must be an integer');
  if (pos < 0 || pos > doc.length) {
    throw new RangeError(`position ${pos} is outside the document (length ${doc.length})`);
  }
}

class SequenceCRDT {
  constructor(siteId) {
    if (!siteId) throw new Error('siteId is required');
    this.siteId = String(siteId);
    this.counter = 0;
    this.byId = new Map();      // idKey -> node { id, parent, ch, deleted }
    this.children = new Map();  // parentKey (or ROOT) -> array of child ids, sorted desc
    this.children.set(ROOT, []);
  }

  _childList(parentId) {
    const key = parentId === null ? ROOT : idKey(parentId);
    if (!this.children.has(key)) this.children.set(key, []);
    return this.children.get(key);
  }

  /** Flatten the tree into document order (array of nodes). */
  _sequence() {
    const out = [];
    const walk = (parentKey) => {
      for (const childId of this.children.get(parentKey) || []) {
        const node = this.byId.get(idKey(childId));
        out.push(node);
        walk(idKey(childId));
      }
    };
    walk(ROOT);
    return out;
  }

  toString() {
    let out = '';
    for (const n of this._sequence()) if (!n.deleted) out += n.ch;
    return out;
  }

  get length() {
    let n = 0;
    for (const node of this.byId.values()) if (!node.deleted) n++;
    return n;
  }

  _nodeAtVisible(pos) {
    let seen = -1;
    for (const node of this._sequence()) {
      if (!node.deleted) {
        seen++;
        if (seen === pos) return node;
      }
    }
    return null;
  }

  /** Insert `text` at visible position `pos` locally; returns the ops. */
  insert(pos, text) {
    if (typeof text !== 'string') throw new TypeError('text must be a string');
    assertPosition(this, pos);
    const ops = [];
    let parent = pos > 0 ? (this._nodeAtVisible(pos - 1) || {}).id || null : null;
    for (const ch of text) {
      this.counter++;
      const op = { type: 'insert', id: [this.counter, this.siteId], parent, ch };
      this.apply(op);
      ops.push(op);
      parent = op.id;
    }
    return ops;
  }

  /** Delete `count` visible characters starting at `pos`; returns ops. */
  delete(pos, count) {
    assertPosition(this, pos);
    if (!Number.isInteger(count)) throw new TypeError('count must be an integer');
    if (count < 0) throw new RangeError('count must not be negative');
    const ops = [];
    for (let k = 0; k < count; k++) {
      const node = this._nodeAtVisible(pos);
      if (!node) break;
      const op = { type: 'delete', id: node.id };
      this.apply(op);
      ops.push(op);
    }
    return ops;
  }

  apply(op) {
    if (!op || typeof op !== 'object') throw new TypeError('op must be an object');
    if (op.type === 'insert') return this._applyInsert(op);
    if (op.type === 'delete') return this._applyDelete(op);
    throw new Error('unknown op type: ' + op.type);
  }

  _applyInsert(op) {
    if (!isValidId(op.id)) throw new TypeError('insert op needs an id of [counter, siteId]');
    if (op.parent !== null && !isValidId(op.parent)) {
      throw new TypeError('insert op parent must be null or an id of [counter, siteId]');
    }
    // One node carries exactly one character (one code point — an
    // astral character is a surrogate pair but still one character).
    if (typeof op.ch !== 'string' || [...op.ch].length !== 1) {
      throw new TypeError('insert op ch must be a single character');
    }
    const key = idKey(op.id);
    if (this.byId.has(key)) return false; // duplicate delivery
    if (op.parent !== null && !this.byId.has(idKey(op.parent))) {
      throw new Error('insert parent not yet known: ' + idKey(op.parent));
    }
    const node = { id: op.id, parent: op.parent, ch: op.ch, deleted: false };
    this.byId.set(key, node);
    const siblings = this._childList(op.parent);
    // Keep children sorted by id descending (RGA sibling rule).
    let i = 0;
    while (i < siblings.length && compareIds(siblings[i], op.id) > 0) i++;
    siblings.splice(i, 0, op.id);
    if (op.id[1] === this.siteId && op.id[0] > this.counter) this.counter = op.id[0];
    return true;
  }

  _applyDelete(op) {
    if (!isValidId(op.id)) throw new TypeError('delete op needs an id of [counter, siteId]');
    const node = this.byId.get(idKey(op.id));
    if (!node) throw new Error('delete target not yet known: ' + idKey(op.id));
    if (node.deleted) return false;
    node.deleted = true;
    return true;
  }

  /** Full state for late joiners. */
  snapshot() {
    return {
      counter: this.counter,
      nodes: [...this.byId.values()].map(n => ({ id: n.id, parent: n.parent, ch: n.ch, deleted: n.deleted })),
    };
  }

  static fromSnapshot(siteId, snap) {
    if (!snap || !Array.isArray(snap.nodes)) {
      throw new TypeError('snapshot must be an object with a nodes array');
    }
    const doc = new SequenceCRDT(siteId);
    // Insert parents before children: sort by counter depth is not a
    // topological order, so loop until every node is placed.
    const pending = [...snap.nodes];
    let guard = pending.length * pending.length + 1;
    while (pending.length && guard-- > 0) {
      const n = pending.shift();
      if (n.parent === null || doc.byId.has(idKey(n.parent))) {
        doc._applyInsert({ type: 'insert', id: n.id, parent: n.parent, ch: n.ch });
        if (n.deleted) doc._applyDelete({ type: 'delete', id: n.id });
      } else {
        pending.push(n);
      }
    }
    if (pending.length) throw new Error('snapshot has orphaned nodes');
    return doc;
  }
}

export { SequenceCRDT, compareIds, idKey };
