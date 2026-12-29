// Token-based code completion for the LSP-lite index.
//
// A statistical completer in the spirit of n-gram code models: it learns
// the workspace's identifier vocabulary, how often each identifier is
// used, and which identifiers tend to follow which (bigrams), then ranks
// prefix matches by that evidence. Declared symbols (from the LSP-lite
// scanner) are boosted — a name the workspace actually declares is a
// better guess than a merely frequent token — and member completions
// (`obj.`) are answered from the properties the workspace really uses
// after a dot on that receiver name.
//
// This is deliberately not an AST/type-aware completer: it cannot know
// that `cart` is a `Cart`. What it guarantees is determinism (same
// corpus, same ranking), prefix fidelity (every suggestion starts with
// the typed prefix), and honest provenance (each suggestion carries the
// evidence that ranked it). The interface — documents in, ranked
// completions out — matches the LSP-lite module so a model-backed
// completer can replace it without changing callers.

import { extractSymbols, stripNoise } from './index.js';

const IDENT_RE = /[A-Za-z_$][A-Za-z0-9_$]*/g;
const KEYWORDS = [
  'async', 'await', 'break', 'case', 'catch', 'class', 'const',
  'continue', 'default', 'delete', 'do', 'else', 'export', 'extends',
  'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof',
  'let', 'new', 'of', 'return', 'static', 'super', 'switch', 'this',
  'throw', 'try', 'typeof', 'var', 'void', 'while', 'yield',
];

function tokenize(text) {
  return stripNoise(text).match(IDENT_RE) ?? [];
}

export function createCompletionEngine() {
  const docs = new Map(); // uri -> { tokens, symbols }
  const freq = new Map(); // token -> total occurrences
  const bigrams = new Map(); // prev -> Map(next -> count)
  const members = new Map(); // receiver -> Map(member -> count)
  const declared = new Map(); // name -> { kind, count }

  function bump(map, key, by = 1) {
    map.set(key, (map.get(key) ?? 0) + by);
  }

  function indexDocument(uri, text) {
    removeDocument(uri);
    const tokens = tokenize(text);
    const symbols = extractSymbols(uri, text);
    const memberPairs = [];
    docs.set(uri, { tokens, symbols, memberPairs });
    let prev = null;
    for (const tok of tokens) {
      bump(freq, tok);
      if (prev !== null) {
        if (!bigrams.has(prev)) bigrams.set(prev, new Map());
        bump(bigrams.get(prev), tok);
      }
      prev = tok;
    }
    // Member usage: `receiver.member` pairs in the cleaned token stream
    // are not adjacent tokens (the dot is not a token), so scan the
    // cleaned text directly.
    const clean = stripNoise(text);
    const memberRe = /([A-Za-z_$][A-Za-z0-9_$]*)\s*\.\s*([A-Za-z_$][A-Za-z0-9_$]*)/g;
    let m;
    while ((m = memberRe.exec(clean)) !== null) {
      memberPairs.push([m[1], m[2]]);
      if (!members.has(m[1])) members.set(m[1], new Map());
      bump(members.get(m[1]), m[2]);
    }
    for (const s of symbols) {
      const cur = declared.get(s.name) ?? { kind: s.kind, count: 0 };
      cur.count += 1;
      declared.set(s.name, cur);
    }
    return symbols;
  }

  function removeDocument(uri) {
    const doc = docs.get(uri);
    if (!doc) return;
    docs.delete(uri);
    // Rebuild counts from the surviving documents: simpler and exact,
    // and document removal is rare next to keystroke-rate completion.
    freq.clear(); bigrams.clear(); members.clear(); declared.clear();
    const surviving = [...docs.entries()];
    docs.clear();
    for (const [u, d] of surviving) {
      // Re-index from stored tokens/symbols without recursion.
      docs.set(u, d);
      let prev = null;
      for (const tok of d.tokens) {
        bump(freq, tok);
        if (prev !== null) {
          if (!bigrams.has(prev)) bigrams.set(prev, new Map());
          bump(bigrams.get(prev), tok);
        }
        prev = tok;
      }
      for (const [receiver, member] of d.memberPairs) {
        if (!members.has(receiver)) members.set(receiver, new Map());
        bump(members.get(receiver), member);
      }
      for (const s of d.symbols) {
        const cur = declared.get(s.name) ?? { kind: s.kind, count: 0 };
        cur.count += 1;
        declared.set(s.name, cur);
      }
    }
  }

  function rank(candidates, { prefix, preceding }) {
    const after = preceding ? bigrams.get(preceding) : null;
    const scored = [];
    for (const name of candidates) {
      if (!name.startsWith(prefix)) continue;
      const f = freq.get(name) ?? 0;
      const bigram = after?.get(name) ?? 0;
      const isDeclared = declared.has(name);
      // Declared beats frequent beats rare; a bigram hit after the
      // actual preceding token beats both. Weights are multiplicative
      // evidence on a log scale so ordering is stable and explainable.
      let score = Math.log1p(f);
      if (isDeclared) score += 4;
      if (bigram > 0) score += 6 + Math.log1p(bigram);
      scored.push({
        name,
        kind: isDeclared ? declared.get(name).kind : (KEYWORDS.includes(name) ? 'keyword' : 'token'),
        score: Math.round(score * 1000) / 1000,
        evidence: { frequency: f, afterPreceding: bigram, declared: isDeclared },
      });
    }
    scored.sort((a, b) => b.score - a.score || b.evidence.frequency - a.evidence.frequency || a.name.localeCompare(b.name));
    return scored;
  }

  // Complete an identifier prefix. `preceding` is the token before the
  // cursor (drives the bigram evidence); `limit` caps the list.
  function complete(prefix, { preceding = null, limit = 10 } = {}) {
    if (typeof prefix !== 'string') return [];
    const candidates = new Set([...freq.keys(), ...declared.keys(), ...KEYWORDS]);
    return rank(candidates, { prefix, preceding }).slice(0, limit);
  }

  // Complete a member access: `receiver.<prefix>`.
  function completeMember(receiver, prefix, { limit = 10 } = {}) {
    const known = members.get(receiver);
    if (!known) return [];
    const scored = [];
    for (const [name, count] of known.entries()) {
      if (!name.startsWith(prefix)) continue;
      scored.push({
        name,
        kind: declared.get(name)?.kind ?? 'property',
        score: Math.round((Math.log1p(count) + (declared.has(name) ? 4 : 0)) * 1000) / 1000,
        evidence: { frequency: freq.get(name) ?? 0, onReceiver: count, declared: declared.has(name) },
      });
    }
    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    return scored.slice(0, limit);
  }

  function stats() {
    return {
      documents: docs.size,
      vocabulary: freq.size,
      declaredSymbols: declared.size,
      bigramSources: bigrams.size,
      memberReceivers: members.size,
    };
  }

  return { indexDocument, removeDocument, complete, completeMember, stats };
}
