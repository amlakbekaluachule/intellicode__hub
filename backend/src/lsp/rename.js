// Rename-symbol refactoring on top of the LSP-lite index.
//
// A rename is only as safe as the occurrence search behind it. This
// module reuses the index's scanner, which finds word-boundary
// occurrences in the *cleaned* token stream (strings and comments are
// blanked before scanning, with offsets preserved), so a rename never
// touches a name that merely appears inside a string literal or a
// comment, and never rewrites a longer identifier that contains the
// name as a substring.
//
// Safety rules, all enforced before any edit is produced:
//   - the old name must be *declared* somewhere in the workspace
//     (renaming a builtin or an unknown token is refused);
//   - the new name must be a valid identifier and not a keyword;
//   - the new name must not already be declared anywhere in the
//     workspace, and must not shadow a builtin — a workspace-wide
//     rename that collides would silently rebind call sites;
//   - applying edits verifies the text at each edit site still holds
//     the old name, so a document changed since planning fails loudly
//     instead of corrupting code.
//
// Scope honesty: the index is name-based, not scope-based — two
// unrelated same-named locals in different functions are renamed
// together. That is the documented limit of the heuristic scanner; a
// parser-backed index can narrow it without changing this interface.

const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const',
  'continue', 'default', 'delete', 'do', 'else', 'export', 'extends',
  'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof',
  'let', 'new', 'of', 'return', 'static', 'super', 'switch', 'this',
  'throw', 'try', 'typeof', 'var', 'void', 'while', 'yield',
]);
const BUILTINS = new Set([
  'console', 'Math', 'JSON', 'Object', 'Array', 'String', 'Number',
  'Boolean', 'Promise', 'Error', 'TypeError', 'RangeError', 'Map',
  'Set', 'WeakMap', 'WeakSet', 'Date', 'RegExp', 'Symbol', 'BigInt',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'require', 'module',
  'exports', 'process', 'Buffer', 'setTimeout', 'clearTimeout',
  'setInterval', 'clearInterval', 'fetch',
]);

export function planRename(index, oldName, newName) {
  if (!IDENT_RE.test(newName ?? '')) {
    return { ok: false, reason: 'invalid-name', message: `'${newName}' is not a valid identifier` };
  }
  if (KEYWORDS.has(newName)) {
    return { ok: false, reason: 'invalid-name', message: `'${newName}' is a reserved keyword` };
  }
  if (oldName === newName) {
    return { ok: false, reason: 'same-name', message: 'The new name is the same as the old name' };
  }
  if (index.definition(oldName).length === 0) {
    return { ok: false, reason: 'not-declared', message: `'${oldName}' is not declared in the workspace` };
  }
  if (BUILTINS.has(newName) || index.definition(newName).length > 0) {
    return { ok: false, reason: 'name-collision', message: `'${newName}' is already in use in the workspace` };
  }
  const edits = index.references(oldName).map((hit) => ({
    uri: hit.uri,
    line: hit.line,
    character: hit.character,
    length: oldName.length,
    oldText: oldName,
    newText: newName,
  }));
  edits.sort((a, b) => a.uri.localeCompare(b.uri) || a.line - b.line || a.character - b.character);
  return {
    ok: true,
    edits,
    filesChanged: new Set(edits.map((e) => e.uri)).size,
    occurrences: edits.length,
  };
}

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

// Apply one document's edits to its text. Edits are spliced from the
// end of the document backwards so earlier offsets stay valid; each
// site is checked against the expected old text first.
export function applyEdits(text, edits) {
  const starts = lineStarts(text);
  const withOffsets = edits.map((e) => ({
    ...e,
    offset: (starts[e.line] ?? 0) + e.character,
  }));
  withOffsets.sort((a, b) => b.offset - a.offset);
  let out = text;
  for (const e of withOffsets) {
    const found = out.slice(e.offset, e.offset + e.length);
    if (e.oldText !== undefined && found !== e.oldText) {
      throw new Error(
        `Rename edit does not match the document at line ${e.line + 1}: expected '${e.oldText}', found '${found}' (document changed since planning?)`,
      );
    }
    out = out.slice(0, e.offset) + e.newText + out.slice(e.offset + e.length);
  }
  return out;
}

// Plan and apply in one step over a Map of uri -> text. Returns the
// plan (with ok/reason) and, on success, a Map of uri -> new text for
// every changed document.
export function renameInDocuments(index, texts, oldName, newName) {
  const plan = planRename(index, oldName, newName);
  if (!plan.ok) return { ...plan, documents: new Map() };
  const byUri = new Map();
  for (const e of plan.edits) {
    if (!byUri.has(e.uri)) byUri.set(e.uri, []);
    byUri.get(e.uri).push(e);
  }
  const documents = new Map();
  for (const [uri, edits] of byUri.entries()) {
    const text = texts.get(uri);
    if (text === undefined) {
      return { ok: false, reason: 'missing-document', message: `No text supplied for ${uri}`, documents: new Map() };
    }
    documents.set(uri, applyEdits(text, edits));
  }
  return { ...plan, documents };
}
