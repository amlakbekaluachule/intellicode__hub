// LSP-lite: a heuristic language index for JavaScript/TypeScript sources.
//
// Provides the three features the editor UI needs — go-to-definition,
// find-references, and diagnostics — without shipping a full compiler.
// The scanner is line-based with a small string/comment-aware state
// machine. It is deliberately conservative: it indexes top-level and
// class-member declarations it can recognize, and its diagnostics only
// report conditions it can establish mechanically (duplicate
// declarations, unbalanced delimiters, declared-but-unused symbols).
// The production path is a real parser (TypeScript compiler API); this
// module's interface (documents in, locations/diagnostics out) is shaped
// so that swap does not change callers.

const IDENT = '[A-Za-z_$][A-Za-z0-9_$]*';
const DECL_PATTERNS = [
  { kind: 'function', re: new RegExp(`^\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s+(${IDENT})\\s*\\(`) },
  { kind: 'class', re: new RegExp(`^\\s*(?:export\\s+)?(?:default\\s+)?(?:abstract\\s+)?class\\s+(${IDENT})`) },
  { kind: 'variable', re: new RegExp(`^\\s*(?:export\\s+)?(?:const|let|var)\\s+(${IDENT})\\s*[:=]`) },
  { kind: 'function', re: new RegExp(`^\\s*(?:export\\s+)?(?:const|let|var)\\s+(${IDENT})\\s*=\\s*(?:async\\s*)?(?:\\([^)]*\\)|${IDENT})\\s*=>`) },
  { kind: 'method', re: new RegExp(`^\\s{2,}(?:async\\s+)?(?:get\\s+|set\\s+)?(${IDENT})\\s*\\([^)]*\\)\\s*\\{`) },
];

const BUILTINS = new Set([
  'console', 'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean',
  'Promise', 'Error', 'TypeError', 'RangeError', 'Map', 'Set', 'WeakMap',
  'WeakSet', 'Date', 'RegExp', 'Symbol', 'BigInt', 'parseInt', 'parseFloat',
  'isNaN', 'isFinite', 'require', 'module', 'exports', 'process', 'Buffer',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch',
]);

// Strip strings and comments for structural scans while preserving
// positions (replaced characters become spaces, newlines kept).
export function stripNoise(text) {
  const out = text.split('');
  let i = 0;
  let state = 'code'; // code | line | block | sq | dq | tpl
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1] ?? '';
    if (state === 'code') {
      if (c === '/' && n === '/') { out[i] = out[i + 1] = ' '; i += 2; state = 'line'; continue; }
      if (c === '/' && n === '*') { out[i] = out[i + 1] = ' '; i += 2; state = 'block'; continue; }
      if (c === "'") { out[i] = ' '; i += 1; state = 'sq'; continue; }
      if (c === '"') { out[i] = ' '; i += 1; state = 'dq'; continue; }
      if (c === '`') { out[i] = ' '; i += 1; state = 'tpl'; continue; }
      i += 1; continue;
    }
    if (state === 'line') {
      if (c === '\n') state = 'code'; else out[i] = ' ';
      i += 1; continue;
    }
    if (state === 'block') {
      if (c === '*' && n === '/') { out[i] = out[i + 1] = ' '; i += 2; state = 'code'; continue; }
      if (c !== '\n') out[i] = ' ';
      i += 1; continue;
    }
    // string states
    if (c === '\\') { out[i] = ' '; if (n && n !== '\n') out[i + 1] = ' '; i += 2; continue; }
    if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"') || (state === 'tpl' && c === '`')) {
      out[i] = ' '; i += 1; state = 'code'; continue;
    }
    if (c !== '\n') out[i] = ' ';
    i += 1;
  }
  return out.join('');
}

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

function posFromOffset(starts, offset) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (starts[mid] <= offset) lo = mid; else hi = mid - 1;
  }
  return { line: lo, character: offset - starts[lo] };
}

export function extractSymbols(uri, text) {
  const clean = stripNoise(text);
  const lines = clean.split('\n');
  const symbols = [];
  lines.forEach((lineText, line) => {
    for (const { kind, re } of DECL_PATTERNS) {
      const m = lineText.match(re);
      if (m) {
        const character = lineText.indexOf(m[1], m.index ?? 0);
        symbols.push({ name: m[1], kind, uri, line, character });
        break;
      }
    }
  });
  return symbols;
}

export function findOccurrences(uri, text, name) {
  const clean = stripNoise(text);
  const starts = lineStarts(clean);
  const re = new RegExp(`(?<![A-Za-z0-9_$])${name.replace(/[$]/g, '\\$&')}(?![A-Za-z0-9_$])`, 'g');
  const hits = [];
  let m;
  while ((m = re.exec(clean)) !== null) {
    const { line, character } = posFromOffset(starts, m.index);
    hits.push({ uri, line, character, text: text.split('\n')[line]?.trim() ?? '' });
  }
  return hits;
}

export function computeDiagnostics(uri, text, symbols) {
  const diagnostics = [];
  const clean = stripNoise(text);
  const starts = lineStarts(clean);

  // Duplicate declarations of the same name in one document.
  const seen = new Map();
  for (const s of symbols) {
    if (seen.has(s.name)) {
      diagnostics.push({
        uri, line: s.line, character: s.character, severity: 'error',
        code: 'duplicate-declaration',
        message: `Duplicate declaration of '${s.name}' (first declared on line ${seen.get(s.name) + 1})`,
      });
    } else {
      seen.set(s.name, s.line);
    }
  }

  // Delimiter balance over the whole document.
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  let unbalanced = null;
  for (let i = 0; i < clean.length && !unbalanced; i += 1) {
    const c = clean[i];
    if (c === '(' || c === '[' || c === '{') stack.push({ c, i });
    else if (pairs[c]) {
      const top = stack.pop();
      if (!top || top.c !== pairs[c]) {
        const { line, character } = posFromOffset(starts, i);
        unbalanced = { uri, line, character, severity: 'error', code: 'unbalanced-delimiter', message: `Unmatched '${c}'` };
      }
    }
  }
  if (!unbalanced && stack.length > 0) {
    const top = stack[stack.length - 1];
    const { line, character } = posFromOffset(starts, top.i);
    unbalanced = { uri, line, character, severity: 'error', code: 'unbalanced-delimiter', message: `Unclosed '${top.c}'` };
  }
  if (unbalanced) diagnostics.push(unbalanced);

  // Declared but never used elsewhere in the same document (hint only,
  // and never for exported names, which other files may consume).
  const rawLines = text.split('\n');
  for (const s of symbols) {
    const occurrences = findOccurrences(uri, text, s.name).length;
    const exported = /^\s*export\b/.test(rawLines[s.line] ?? '');
    if (occurrences <= 1 && !exported && !BUILTINS.has(s.name)) {
      diagnostics.push({
        uri, line: s.line, character: s.character, severity: 'hint',
        code: 'unused-symbol',
        message: `'${s.name}' is declared but never used in this document`,
      });
    }
  }

  return diagnostics;
}

export function createIndex() {
  const docs = new Map(); // uri -> { text, symbols }

  function upsertDocument(uri, text) {
    const symbols = extractSymbols(uri, text);
    docs.set(uri, { text, symbols });
    return symbols;
  }

  function removeDocument(uri) {
    docs.delete(uri);
  }

  function documentSymbols(uri) {
    return docs.get(uri)?.symbols ?? [];
  }

  function definition(name) {
    const out = [];
    for (const { symbols } of docs.values()) {
      for (const s of symbols) if (s.name === name) out.push({ ...s });
    }
    return out;
  }

  function references(name, { includeDeclaration = true } = {}) {
    const declKeys = new Set();
    if (!includeDeclaration) {
      for (const d of definition(name)) declKeys.add(`${d.uri}:${d.line}:${d.character}`);
    }
    const out = [];
    for (const [uri, { text }] of docs.entries()) {
      for (const hit of findOccurrences(uri, text, name)) {
        if (!includeDeclaration && declKeys.has(`${hit.uri}:${hit.line}:${hit.character}`)) continue;
        out.push(hit);
      }
    }
    return out;
  }

  function workspaceSymbols(query = '') {
    const q = query.toLowerCase();
    const out = [];
    for (const { symbols } of docs.values()) {
      for (const s of symbols) if (s.name.toLowerCase().includes(q)) out.push({ ...s });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  function diagnostics(uri) {
    const doc = docs.get(uri);
    if (!doc) return [];
    return computeDiagnostics(uri, doc.text, doc.symbols);
  }

  return { upsertDocument, removeDocument, documentSymbols, definition, references, workspaceSymbols, diagnostics };
}
