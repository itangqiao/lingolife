import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { parse } from 'vue/compiler-sfc';

const src = fileURLToPath(new URL('../src/', import.meta.url));
function filesAt(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const relative = prefix + entry.name;
    return entry.isDirectory() ? filesAt(join(directory, entry.name), relative + '/') : [relative];
  });
}
const sourceFiles = filesAt(src);
const read = file => readFileSync(join(src, file), 'utf8');

function localReferences(file) {
  const source = read(file);
  const blocks = file.endsWith('.vue') ? Object.values((({script, scriptSetup}) => ({script, scriptSetup}))(parse(source).descriptor))
    .flatMap(part => part ? [part.content] : []) : [source];
  const result = [];
  for (const code of blocks) {
    const ast = ts.createSourceFile(file + '.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    function visit(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) result.push(node.moduleSpecifier.text);
      }
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0]
        && ts.isStringLiteralLike(node.arguments[0])) result.push(node.arguments[0].text);
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  return result.filter(specifier => specifier.startsWith('.')).map(specifier => resolve(src, dirname(file), specifier));
}

test('route loaders find domain pages, not business components', () => {
  const pages = localReferences('routes/router.ts').filter(file => file.endsWith('.vue'));
  assert.ok(pages.length > 10);
  for (const page of pages) {
    const location = page.slice(src.length);
    assert.match(location, /^(features\/[^/]+\/pages\/[^/]+|routes\/NotFoundPanel)\.vue$/);
    assert.ok(sourceFiles.includes(location), location);
  }
});

test('feature Vue files and use* composables have an explicit role', () => {
  for (const file of sourceFiles) {
    if (file.startsWith('features/') && file.endsWith('.vue')) {
      assert.match(file, /\/(components|pages)\/[^/]+\.vue$/);
    }
    if (/(^|\/)use[A-Z][\w-]*\.ts$/.test(file)) assert.match(file, /(^|\/)composables\//);
  }
});

test('shared frontend primitives do not import feature internals', () => {
  const base = ['api/', 'components/', 'composables/', 'shared/', 'types/', 'utils/'];
  const featureRoot = resolve(src, 'features') + '/';
  for (const file of sourceFiles.filter(file => /\.(vue|ts)$/.test(file) && base.some(prefix => file.startsWith(prefix)))) {
    for (const target of localReferences(file)) assert.ok(!target.startsWith(featureRoot), file + ' -> ' + target.slice(src.length));
  }
});
