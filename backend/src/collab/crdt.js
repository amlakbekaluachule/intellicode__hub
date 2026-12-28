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
 */

function compareIds(a, b) {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] === b[1]) return 0;
  return a[1] < b[1] ? -1 : 1;
}

function idKey(id) { return id[0] + '@' + id[1]; }
const ROOT = '__root__';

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
    if (op.type === 'insert') return this._applyInsert(op);
    if (op.type === 'delete') return this._applyDelete(op);
    throw new Error('unknown op type: ' + op.type);
  }

  _applyInsert(op) {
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
