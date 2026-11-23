#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const requirementsPath = path.join(root, 'references/google-requirements.json');
const typesPath = path.join(root, 'references/types.md');
const begin = '<!-- BEGIN GENERATED: scripts/generate-types-table.mjs -->';
const end = '<!-- END GENERATED: scripts/generate-types-table.mjs -->';

function code(value) {
  return `\`${value}\``;
}

function names(types) {
  if (types.length === 1) return code(types[0]);
  return types.map(code).join(', ');
}

function displayRequired(feature) {
  if (feature.requiredDisplay) return feature.requiredDisplay;
  const entries = [...(feature.required ?? [])];
  const alternatives = (feature.requiredOneOf ?? []).map((group) => {
    const values = group.map(code);
    return `one of ${values.slice(0, -1).join(', ')}${values.length > 1 ? ' or ' : ''}${values.at(-1)}`;
  });
  const compact = entries.map((entry) => {
    if (entry === 'offers.price|offers.priceSpecification.price') return 'price';
    if (entry === 'offers.priceCurrency|offers.priceSpecification.priceCurrency') return 'currency';
    return code(entry);
  });
  if (feature.id === 'breadcrumb') {
    return '`itemListElement` with at least two `ListItem`s. Each needs `position`; `name` (unless `item` is a named Thing); and `item` (except on the last item)';
  }
  if (feature.id === 'merchant-listing') return '`name`, `image`, `offers`, price, and currency';
  return [...compact, ...alternatives].join('; ') || 'None';
}

function displayRecommended(feature) {
  if (feature.recommendedDisplay) return feature.recommendedDisplay;
  return feature.recommended?.length ? feature.recommended.map(code).join(', ') : '—';
}

function makeSection(data) {
  const active = data.features.filter((feature) => feature.status === 'active');
  const retired = data.features.filter((feature) => feature.status === 'retired');
  const rows = active.map((feature) => {
    const typeLabel = feature.id === 'product-snippet'
      ? '`Product` — product snippets'
      : feature.id === 'merchant-listing'
        ? '`Product` — merchant listing'
        : names(feature.types);
    const linkedType = `[${typeLabel}](${feature.guide})`;
    const required = displayRequired(feature);
    const recommended = displayRecommended(feature);
    const restrictions = feature.restrictions || '—';
    return `| ${linkedType} | ${feature.use} | ${required} | ${recommended} | ${restrictions} |`;
  });
  const retiredHeading = '## No longer shown as Google rich results';
  const retiredRows = retired.map((feature) => {
    const details = feature.id === 'faq'
      ? 'FAQ rich results stopped appearing in May 2026. The markup remains valid schema.org.'
      : feature.id === 'howto'
        ? 'HowTo rich results were deprecated in 2023. `HowToStep` is still used in `Recipe.recipeInstructions`.'
        : `${feature.name} rich results were retired in ${feature.retired}.`;
    return `- **\`${feature.types[0]}\`**: ${details}`;
  });
  return [
    '| Type | Use for | Google required | Commonly recommended | Restrictions |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    retiredHeading,
    '',
    ...retiredRows,
  ].join('\n');
}

const check = process.argv.includes('--check');
if (process.argv.slice(2).some((arg) => arg !== '--check')) {
  console.error('Usage: node scripts/generate-types-table.mjs [--check]');
  process.exit(2);
}

try {
  const data = JSON.parse(await readFile(requirementsPath, 'utf8'));
  const section = makeSection(data);
  const source = await readFile(typesPath, 'utf8');
  const start = source.indexOf(begin);
  const finish = source.indexOf(end);
  if (start < 0 || finish < start) throw new Error('Generated section markers not found in references/types.md');
  const existingEnd = finish + end.length;
  const updated = `${source.slice(0, start)}${begin}\n${section}\n${end}${source.slice(existingEnd)}`;

  if (check) {
    if (updated !== source) {
      console.error('references/types.md is out of date; run node scripts/generate-types-table.mjs');
      process.exitCode = 1;
    } else {
      console.log('references/types.md is up to date');
    }
  } else {
    await writeFile(typesPath, updated);
    console.log('Updated references/types.md');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
