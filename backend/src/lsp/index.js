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
// Names that look like declarations to the line patterns but are
// control-flow keywords or other non-declarations. Without this guard
// an indented `if (x) {` was indexed as a *method named "if"* — which
// polluted workspace symbols, made definition('if') "find" it, let
// rename target a keyword, and produced nonsense unused-symbol hints.
const NOT_DECLARATIONS = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'with', 'else', 'do',
  'return', 'function', 'new', 'typeof', 'case', 'default', 'delete',
  'void', 'in', 'of', 'instanceof', 'await', 'yield', 'throw', 'try',
  'finally', 'class', 'extends', 'super', 'this', 'static',
]);
const DECL_PATTERNS = [
  { kind: 'function', re: new RegExp(`^\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s*\\*?\\s*(${IDENT})\\s*\\(`) },
  { kind: 'class', re: new RegExp(`^\\s*(?:export\\s+)?(?:default\\s+)?(?:abstract\\s+)?class\\s+(${IDENT})`) },
  // Method definitions at any indent (class bodies, object literals
  // spanning lines). The argument list is captured so a *call* whose
  // arguments contain a function/arrow (registerHandler('x', () => {)
  // is not mistaken for a method definition.
  { kind: 'method', re: new RegExp(`^\\s*(?:async\\s+)?(?:get\\s+|set\\s+)?(${IDENT})\\s*\\(([^)]*)\\)\\s*\\{`) },
];
// Object-literal methods that do not start a line: { run() { ... } }.
const INLINE_METHOD_RE = new RegExp(`[{,]\\s*(?:async\\s+)?(?:get\\s+|set\\s+)?(${IDENT})\\s*\\(([^)]*)\\)\\s*\\{`, 'g');
const VAR_DECL_RE = new RegExp(`^\\s*(?:export\\s+)?(?:const|let|var)\\s+(.+)$`);

// Split on `sep` occurrences that sit at bracket depth 0, keeping each
// segment's start offset. Input is cleaned text, so brackets inside
// strings/comments/regexes are already blanked and cannot skew depth.
function splitTopLevel(text, sep = ',') {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth -= 1;
    else if (c === sep && depth === 0) {
      parts.push({ text: text.slice(start, i), start });
      start = i + 1;
    }
  }
  parts.push({ text: text.slice(start), start });
  return parts;
}

function topLevelIndex(text, ch) {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth -= 1;
    else if (c === ch && depth === 0) return i;
  }
  return -1;
}

// Bound names of a destructuring pattern ({ a, b: renamed, c = 1,
// ...rest } / [p, , q] / nested patterns). Property keys are not
// bindings; the name after a top-level ':' is. Defaults are values,
// not bindings, unless the entry has no ':' (then the leading name
// carries the default).
function patternNames(pattern) {
  const names = [];
  let depth = 0;
  let end = pattern.length;
  for (let i = 0; i < pattern.length; i += 1) {
    const c = pattern[i];
    if (c === '{' || c === '[' || c === '(') depth += 1;
    else if (c === '}' || c === ']' || c === ')') {
      depth -= 1;
      if (depth === 0) { end = i; break; }
    }
  }
  for (const { text: raw } of splitTopLevel(pattern.slice(1, end))) {
    const entry = raw.trim();
    if (!entry) continue;
    if (entry.startsWith('...')) {
      const m = entry.slice(3).trim().match(new RegExp(`^(${IDENT})`));
      if (m) names.push(m[1]);
      continue;
    }
    const colon = topLevelIndex(entry, ':');
    const eq = topLevelIndex(entry, '=');
    if (colon !== -1 && (eq === -1 || colon < eq)) {
      const target = entry.slice(colon + 1).trim();
      if (target.startsWith('{') || target.startsWith('[')) names.push(...patternNames(target));
      else {
        const m = target.match(new RegExp(`^(${IDENT})`));
        if (m) names.push(m[1]);
      }
    } else {
      const m = entry.match(new RegExp(`^(${IDENT})`));
      if (m && !NOT_DECLARATIONS.has(m[1])) names.push(m[1]);
    }
  }
  return names;
}

function wordIndex(text, name, from, to) {
  const re = new RegExp(`(?<![A-Za-z0-9_$])${name.replace(/[$]/g, '\\$&')}(?![A-Za-z0-9_$])`);
  const idx = text.slice(from, to).search(re);
  return idx === -1 ? -1 : from + idx;
}

// All bindings introduced by one const/let/var line: multiple
// declarators (const a = 1, b = 2), bare declarations (let lone;),
// type-annotated names (const x: T = 1), arrow/function assignments,
// and destructuring patterns.
function declarationSymbols(uri, lineText, line) {
  const m = lineText.match(VAR_DECL_RE);
  if (!m) return null;
  const rest = m[1];
  const restStart = lineText.length - rest.length;
  const symbols = [];
  for (const seg of splitTopLevel(rest)) {
    const segAbsStart = restStart + seg.start;
    const trimmed = seg.text.trim();
    if (!trimmed) continue;
    const contentStart = segAbsStart + (seg.text.length - seg.text.trimStart().length);
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      let cursor = contentStart;
      for (const name of patternNames(trimmed)) {
        const character = wordIndex(lineText, name, cursor, segAbsStart + seg.text.length);
        if (character === -1) continue;
        symbols.push({ name, kind: 'variable', uri, line, character });
        cursor = character + name.length;
      }
    } else {
      const nm = trimmed.match(new RegExp(`^(${IDENT})`));
      if (nm && !NOT_DECLARATIONS.has(nm[1])) {
        symbols.push({ name: nm[1], kind: 'variable', uri, line, character: contentStart });
      }
    }
  }
  return symbols;
}

const BUILTINS = new Set([
  'console', 'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean',
  'Promise', 'Error', 'TypeError', 'RangeError', 'Map', 'Set', 'WeakMap',
  'WeakSet', 'Date', 'RegExp', 'Symbol', 'BigInt', 'parseInt', 'parseFloat',
  'isNaN', 'isFinite', 'require', 'module', 'exports', 'process', 'Buffer',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch',
]);

// Strip strings, comments and regex literals for structural scans
// while preserving positions (replaced characters become spaces,
// newlines kept). Two subtleties decide whether the scans built on
// this are trustworthy:
//
//   - Template literals: the literal text is noise, but a `${ ... }`
//     interpolation is real code — identifiers, calls and ternaries
//     inside it must stay visible. (Previously the whole template was
//     blanked, so rename missed `${count}` and left broken code
//     behind, and references/diagnostics undercounted.) A state stack
//     tracks interpolations by brace depth, so nested templates and
//     object literals inside interpolations work.
//   - Regex literals: a `/` that starts a regex (heuristic: the
//     previous significant token cannot end an expression — start of
//     input, an operator/opening delimiter, or a keyword like
//     `return`) is blanked like a string. Previously a quote or brace
//     inside a regex (e.g. /'/ or /}/) switched the scanner into
//     string state and silently blanked the rest of the file.
const REGEX_PREFIX_KEYWORDS = new Set([
  'return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new',
  'instanceof', 'yield', 'await', 'do', 'else', 'throw',
]);
const REGEX_PREFIX_CHARS = new Set(['', '(', '[', '{', ',', ';', ':', '=', '!', '&', '|', '?', '+', '-', '*', '%', '~', '^', '<', '>', '/']);

export function stripNoise(text) {
  const out = text.split('');
  let i = 0;
  let state = 'code'; // code | line | block | sq | dq | tpl | regex
  const stack = []; // { type: 'tpl' } | { type: 'interp', depth }
  let braceDepth = 0;
  let regexClass = false;
  // Last significant token in code state, for the regex heuristic:
  // `lastSig` is the last non-space character (or 'v' after a value:
  // identifier, number, string, regex, `)`, `]`), `lastWord` the last
  // identifier/keyword completed.
  let lastSig = '';
  let lastWord = '';
  let word = '';

  const blank = (j) => { if (text[j] !== '\n') out[j] = ' '; };
  const regexAllowed = () => REGEX_PREFIX_CHARS.has(lastSig)
    || (lastSig === 'v' && REGEX_PREFIX_KEYWORDS.has(lastWord));

  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1] ?? '';
    if (state === 'code') {
      if (c === '/' && n === '/') { out[i] = out[i + 1] = ' '; i += 2; state = 'line'; continue; }
      if (c === '/' && n === '*') { out[i] = out[i + 1] = ' '; i += 2; state = 'block'; continue; }
      if (c === '/' && regexAllowed()) {
        blank(i); i += 1; state = 'regex'; regexClass = false; word = ''; continue;
      }
      if (c === "'") { blank(i); i += 1; state = 'sq'; word = ''; continue; }
      if (c === '"') { blank(i); i += 1; state = 'dq'; word = ''; continue; }
      if (c === '`') { blank(i); i += 1; stack.push({ type: 'tpl' }); state = 'tpl'; word = ''; continue; }
      if (c === '{') {
        braceDepth += 1; lastSig = '{'; lastWord = word; word = ''; i += 1; continue;
      }
      if (c === '}') {
        const top = stack[stack.length - 1];
        if (top && top.type === 'interp' && braceDepth === top.depth) {
          stack.pop(); state = 'tpl'; i += 1; continue;
        }
        braceDepth = Math.max(0, braceDepth - 1); lastSig = 'v'; lastWord = word; word = ''; i += 1; continue;
      }
      if (/[A-Za-z_$]/.test(c)) { word += c; lastSig = 'v'; i += 1; continue; }
      if (/[0-9]/.test(c)) { lastSig = 'v'; i += 1; continue; }
      if (c === ')' || c === ']') { lastSig = 'v'; lastWord = word; word = ''; i += 1; continue; }
      if (/\s/.test(c)) { if (word) { lastWord = word; word = ''; } i += 1; continue; }
      lastSig = c; lastWord = word; word = '';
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
    if (state === 'regex') {
      if (c === '\\') { blank(i); if (n) blank(i + 1); i += 2; continue; }
      if (c === '[') regexClass = true;
      else if (c === ']') regexClass = false;
      else if (c === '\n') { state = 'code'; lastSig = 'v'; i += 1; continue; } // unterminated: bail
      else if (c === '/' && !regexClass) {
        blank(i); i += 1;
        while (i < text.length && /[a-z]/i.test(text[i])) { blank(i); i += 1; } // flags
        state = 'code'; lastSig = 'v'; lastWord = ''; word = ''; continue;
      }
      blank(i); i += 1; continue;
    }
    if (state === 'tpl') {
      if (c === '\\') { blank(i); if (n) blank(i + 1); i += 2; continue; }
      if (c === '`') {
        blank(i); i += 1;
        stack.pop(); // the { type: 'tpl' } entry
        state = 'code'; lastSig = 'v'; lastWord = ''; word = ''; continue;
      }
      if (c === '$' && n === '{') {
        // Interpolation: real code — keep both characters (the brace
        // pair also keeps delimiter-balance checks honest) and scan
        // as code until the matching close brace.
        stack.push({ type: 'interp', depth: braceDepth });
        i += 2; state = 'code'; lastSig = '{'; lastWord = ''; word = ''; continue;
      }
      blank(i); i += 1; continue;
    }
    // string states (sq | dq)
    if (c === '\\') { blank(i); if (n && n !== '\n') blank(i + 1); i += 2; continue; }
    if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"')) {
      blank(i); i += 1; state = 'code'; lastSig = 'v'; lastWord = ''; word = ''; continue;
    }
    if (c === '\n') { state = 'code'; lastSig = ''; i += 1; continue; } // unterminated string: bail at EOL
    blank(i); i += 1;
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
    const declared = declarationSymbols(uri, lineText, line);
    if (declared) symbols.push(...declared);
    if (!declared) {
      for (const { kind, re } of DECL_PATTERNS) {
        const m = lineText.match(re);
        if (m) {
          if (NOT_DECLARATIONS.has(m[1])) break;
          // A call whose arguments contain a function/arrow is not a
          // method definition (see DECL_PATTERNS note).
          if (kind === 'method' && /function|=>/.test(m[2] ?? '')) break;
          const character = lineText.indexOf(m[1], m.index ?? 0);
          symbols.push({ name: m[1], kind, uri, line, character });
          break;
        }
      }
    }
    // Object-literal methods that do not start the line.
    INLINE_METHOD_RE.lastIndex = 0;
    let im;
    while ((im = INLINE_METHOD_RE.exec(lineText)) !== null) {
      const name = im[1];
      if (NOT_DECLARATIONS.has(name)) continue;
      if (/function|=>/.test(im[2] ?? '')) continue;
      if (symbols.some((s) => s.line === line && s.name === name)) continue;
      const character = wordIndex(lineText, name, im.index, lineText.length);
      if (character !== -1) symbols.push({ name, kind: 'method', uri, line, character });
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
