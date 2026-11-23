import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const here = path.dirname(fileURLToPath(import.meta.url));
const checker = path.join(here, 'check-jsonld.mjs');
const vocab = path.join(here, 'fixtures', 'schemaorg-mini.jsonld');
const fixtures = path.join(here, 'fixtures');

function run(file, ...args) {
  return spawnSync(process.execPath, [checker, path.join(fixtures, file), '--vocab', vocab, '--json', ...args], { encoding: 'utf8' });
}

function report(result) {
  assert.ok(result.stdout, result.stderr);
  return JSON.parse(result.stdout);
}

function codes(result) {
  const parsed = report(result);
  return [
    ...parsed.issues,
    ...parsed.blocks.flatMap((block) => [
      ...block.issues,
      ...block.entities.flatMap((entity) => entity.issues),
    ]),
  ].map((item) => item.code);
}

test('valid Article passes vocabulary and Google checks', () => {
  const result = run('article-valid.json');
  const parsed = report(result);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(parsed.blocks[0].entities[0].types[0], 'Article');
  assert.equal(parsed.blocks[0].entities[0].topLevel, true);
  assert.ok(parsed.blocks[0].entities.some((entity) => entity.types[0] === 'Person'));
});

test('invalid JSON reports a block-indexed parse error', () => {
  const result = run('article-invalid.json');
  assert.equal(result.status, 1);
  assert.ok(codes(result).includes('invalid-json'));
  assert.match(report(result).blocks[0].issues[0].message, /block 1/i);
});

test('all JSON-LD script blocks are checked and duplicate top-level types are warned', () => {
  const result = run('two-blocks.html');
  const parsed = report(result);
  assert.equal(result.status, 0);
  assert.deepEqual(parsed.blocks.map((block) => block.index), [1, 2]);
  assert.ok(codes(result).includes('duplicate-top-level-type'));
});

test('wrong-case type is unknown and suggests the case-correct type', () => {
  const result = run('article-wrong-case.json');
  assert.equal(result.status, 1);
  const parsed = report(result);
  const unknown = parsed.blocks[0].entities[0].issues.find((item) => item.code === 'unknown-type');
  assert.match(unknown.message, /Did you mean Article\?/);
});

test('relative image URL is an error', () => {
  const result = run('article-relative-url.json');
  assert.equal(result.status, 1);
  assert.ok(codes(result).includes('relative-url'));
});

test('price symbols and separators are rejected', () => {
  const result = run('product-bad-price.json');
  assert.equal(result.status, 1);
  assert.ok(codes(result).includes('invalid-price'));
  const parsed = report(result);
  const product = parsed.blocks[0].entities[0];
  assert.ok(product.issues.some((item) => item.code === 'missing-recommended' && item.message.startsWith('Product snippet')));
  assert.ok(product.issues.some((item) => item.code === 'missing-recommended' && item.message.startsWith('Product — merchant listing')));
});

test('merchant listing reports missing required offer fields', () => {
  const result = run('merchant-missing-fields.json');
  assert.equal(result.status, 1);
  const found = codes(result);
  assert.ok(found.includes('missing-required'));
  assert.ok(found.includes('missing-required-offer'));
});

test('FAQPage is reported as retired, not as an unknown type', () => {
  const result = run('faq-retired.json');
  assert.equal(result.status, 0);
  const found = codes(result);
  assert.ok(found.includes('retired-feature'));
  assert.ok(!found.includes('unknown-type'));
});

test('BreadcrumbList with one item is rejected', () => {
  const result = run('breadcrumb-one-item.json');
  assert.equal(result.status, 1);
  assert.ok(codes(result).includes('breadcrumb-too-short'));
});

test('--compare-visible warns for text absent from rendered content', () => {
  const result = run('visible-mismatch.html', '--compare-visible');
  assert.equal(result.status, 0);
  assert.ok(codes(result).includes('visible-content-heuristic'));
});

test('generated type table is current', () => {
  const generator = path.join(here, 'generate-types-table.mjs');
  const result = spawnSync(process.execPath, [generator, '--check'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test('format checks run without a vocabulary', () => {
  const result = spawnSync(process.execPath, [checker, path.join(fixtures, 'product-bad-price.json'), '--no-vocab', '--json'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.ok(codes(result).includes('invalid-price'));
});
