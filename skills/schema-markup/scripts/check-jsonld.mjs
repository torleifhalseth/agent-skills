#!/usr/bin/env node
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REQUIREMENTS_PATH = path.join(SCRIPT_DIR, '..', 'references', 'google-requirements.json');
const VOCAB_URL = 'https://schema.org/version/latest/schemaorg-current-https.jsonld';
const CACHE_PATH = path.join(os.tmpdir(), 'schema-markup-cache', 'schemaorg-current-https.jsonld');

function usage() {
  return 'Usage: node scripts/check-jsonld.mjs <url|file.html|file.json|-> [--json] [--feature <id>] [--vocab <path>] [--no-vocab] [--compare-visible]';
}

function parseArgs(args) {
  const parsed = { json: false, feature: null, vocab: null, noVocab: false, compareVisible: false };
  if (!args.length || args[0].startsWith('--')) throw new Error(usage());
  parsed.input = args[0];
  for (let i = 1; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--json') parsed.json = true;
    else if (arg === '--no-vocab') parsed.noVocab = true;
    else if (arg === '--compare-visible') parsed.compareVisible = true;
    else if (arg === '--feature' || arg === '--vocab') {
      const value = args[i + 1];
      if (!value || value.startsWith('--')) throw new Error(`${arg} requires a value.\n${usage()}`);
      parsed[arg === '--feature' ? 'feature' : 'vocab'] = value;
      i += 1;
    } else throw new Error(`Unknown option: ${arg}\n${usage()}`);
  }
  if (parsed.noVocab && parsed.vocab) throw new Error('Use either --no-vocab or --vocab, not both.');
  return parsed;
}

function issue(severity, code, message) {
  return { severity, code, message };
}

function absoluteHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let text = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { text += chunk; });
    process.stdin.on('end', () => resolve(text));
    process.stdin.on('error', reject);
  });
}

async function loadInput(input) {
  if (input === '-') return { text: await readStdin(), kind: 'stdin', contentType: '' };
  if (/^https?:\/\//i.test(input)) {
    const response = await fetch(input, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Fetch failed: ${response.status} ${response.statusText}`);
    return {
      text: await response.text(),
      kind: 'url',
      contentType: response.headers.get('content-type') ?? '',
    };
  }
  const text = await readFile(input, 'utf8');
  return { text, kind: path.extname(input).toLowerCase() === '.json' ? 'json-file' : 'html-file', contentType: '' };
}

function extractBlocks(input) {
  const trimmed = input.text.trim();
  if (input.kind === 'json-file'
    || input.contentType.toLowerCase().includes('application/json')
    || (input.kind === 'stdin' && /^[{[]/.test(trimmed))) {
    return [{ index: 1, text: input.text }];
  }

  const blocks = [];
  const scripts = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let match;
  while ((match = scripts.exec(input.text))) {
    const type = match[1].match(/(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (type?.slice(1).find(Boolean)?.split(';')[0].trim().toLowerCase() === 'application/ld+json') {
      blocks.push({ index: blocks.length + 1, text: match[2] });
    }
  }
  return blocks;
}

function schemaTerm(value) {
  if (typeof value !== 'string') return null;
  if (value.startsWith('schema:')) return value.slice('schema:'.length);
  const match = value.match(/^https?:\/\/schema\.org\/?(.+)$/i);
  if (match) return match[1].replace(/^\//, '');
  if (/^https?:\/\/schema\.org\/?$/i.test(value)) return '';
  if (!value.includes(':')) return value;
  return null;
}

function valuesAtPath(value, pathParts) {
  let current = [value];
  for (const part of pathParts) {
    const next = [];
    for (const item of current) {
      const list = Array.isArray(item) ? item : [item];
      for (const entry of list) {
        if (entry && typeof entry === 'object' && !Array.isArray(entry) && Object.hasOwn(entry, part)) {
          const valueAtKey = entry[part];
          next.push(...(Array.isArray(valueAtKey) ? valueAtKey : [valueAtKey]));
        }
      }
    }
    current = next;
  }
  return current;
}

function hasValue(value, path) {
  return path.split('|').some((alternative) => valuesAtPath(value, alternative.split('.'))
    .some((entry) => entry !== null && entry !== undefined && entry !== ''));
}

function asArray(value) {
  return value == null ? [] : Array.isArray(value) ? value.flat(Infinity) : [value];
}

function entityTypes(entity) {
  return asArray(entity['@type']).map(schemaTerm).filter(Boolean);
}

function valueTypes(value) {
  return asArray(value?.['@type']).map(schemaTerm).filter(Boolean);
}

function localKey(key) {
  if (key.startsWith('@')) return null;
  return schemaTerm(key);
}

function vocabLocalId(value) {
  if (typeof value !== 'string') return null;
  if (value.startsWith('schema:')) return value.slice(7);
  const match = value.match(/^https?:\/\/schema\.org\/?(.+)$/i);
  if (match) return match[1].replace(/^\//, '');
  return null;
}

function propertyValue(record, name) {
  for (const [key, value] of Object.entries(record)) {
    if (schemaTerm(key) === name || key.split(':').at(-1) === name) return value;
  }
  return undefined;
}

function vocabularyFromJson(data) {
  const graph = Array.isArray(data?.['@graph']) ? data['@graph'] : [];
  const entries = new Map();
  for (const record of graph) {
    const id = vocabLocalId(record?.['@id']);
    if (id) entries.set(id, record);
  }
  const types = new Set();
  const properties = new Map();
  const superclasses = new Map();
  for (const [id, record] of entries) {
    const kinds = asArray(record['@type']).map((item) => String(item).split(':').at(-1));
    const superValues = asArray(propertyValue(record, 'subClassOf')).map((item) => vocabLocalId(item?.['@id'] ?? item)).filter(Boolean);
    if (kinds.some((kind) => /Class$/i.test(kind)) || superValues.length) {
      types.add(id);
      superclasses.set(id, superValues);
    }
    const domain = asArray(propertyValue(record, 'domainIncludes')).map((item) => vocabLocalId(item?.['@id'] ?? item)).filter(Boolean);
    const range = asArray(propertyValue(record, 'rangeIncludes')).map((item) => vocabLocalId(item?.['@id'] ?? item)).filter(Boolean);
    if (kinds.some((kind) => /Property$/i.test(kind)) || domain.length || range.length) {
      properties.set(id, { domain, range });
    }
  }
  return {
    types,
    properties,
    entries,
    isSubclass(child, parent) {
      const seen = new Set();
      const pending = [...(superclasses.get(child) ?? [])];
      while (pending.length) {
        const current = pending.pop();
        if (current === parent) return true;
        if (seen.has(current)) continue;
        seen.add(current);
        pending.push(...(superclasses.get(current) ?? []));
      }
      return false;
    },
  };
}

async function loadVocabulary(options, globalIssues) {
  if (options.noVocab) return null;
  if (options.vocab) {
    try {
      return vocabularyFromJson(JSON.parse(await readFile(options.vocab, 'utf8')));
    } catch (error) {
      throw new Error(`Unable to load vocabulary file ${options.vocab}: ${error.message}`);
    }
  }
  try {
    let text;
    try {
      text = await readFile(CACHE_PATH, 'utf8');
      JSON.parse(text);
    } catch {
      const response = await fetch(VOCAB_URL, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      text = await response.text();
      JSON.parse(text);
      await mkdir(path.dirname(CACHE_PATH), { recursive: true });
      await writeFile(CACHE_PATH, text);
    }
    return vocabularyFromJson(JSON.parse(text));
  } catch (error) {
    globalIssues.push(issue('WARN', 'vocabulary-unavailable', `Could not download schema.org vocabulary and no usable cache was found; vocabulary checks skipped (${error.message}).`));
    return null;
  }
}

function caseSuggestion(term, values) {
  const match = [...values].find((candidate) => candidate.toLowerCase() === term.toLowerCase());
  return match ? ` Did you mean ${match}?` : '';
}

function contextStatus(context) {
  const values = Array.isArray(context) ? context : [context];
  let foundSchema = false;
  let usesHttp = false;
  for (const value of values) {
    if (typeof value === 'string') {
      if (/^https:\/\/schema\.org\/?$/i.test(value)) foundSchema = true;
      if (/^http:\/\/schema\.org\/?$/i.test(value)) {
        foundSchema = true;
        usesHttp = true;
      }
    } else if (value && typeof value === 'object' && /^https?:\/\/schema\.org\/?$/i.test(value['@vocab'] ?? '')) {
      foundSchema = true;
      if (String(value['@vocab']).startsWith('http:')) usesHttp = true;
    }
  }
  return { foundSchema, usesHttp };
}

function addContextIssues(context, hasContext, target) {
  if (!hasContext) return;
  const status = contextStatus(context);
  if (!status.foundSchema) target.push(issue('ERROR', 'invalid-context', '@context must identify schema.org (http or https).'));
  else if (status.usesHttp) target.push(issue('WARN', 'http-context', 'Use https://schema.org for @context; http://schema.org is accepted but not preferred.'));
}

function walkEntities(root, block) {
  const seenContexts = new WeakSet();
  let sawContext = false;
  let typedCount = 0;
  const ids = new Set();
  const references = [];
  let nextIndex = 0;

  function walk(value, inheritedContext, hasInheritedContext, depth, topLevel = false) {
    if (Array.isArray(value)) {
      for (const child of value) walk(child, inheritedContext, hasInheritedContext, depth + 1, depth === 0 || topLevel);
      return;
    }
    if (!value || typeof value !== 'object') return;

    let context = inheritedContext;
    let hasContext = hasInheritedContext;
    if (Object.hasOwn(value, '@context')) {
      context = value['@context'];
      hasContext = true;
      sawContext = true;
      if (!seenContexts.has(value)) {
        addContextIssues(context, true, block.issues);
        seenContexts.add(value);
      }
    }

    const types = entityTypes(value);
    if (types.length) {
      typedCount += 1;
      const entity = {
        index: ++nextIndex,
        types,
        id: typeof value['@id'] === 'string' ? value['@id'] : null,
        topLevel,
        issues: [],
      };
      Object.defineProperty(entity, 'data', { value, enumerable: false });
      if (!hasContext) entity.issues.push(issue('ERROR', 'missing-context', 'This typed entity has no inherited @context.'));
      else if (!seenContexts.has(value)) addContextIssues(context, true, entity.issues);
      block.entities.push(entity);
      if (entity.id) checkUrlValues('@id', entity.id, entity.issues);
    }

    if (!types.length && typeof value['@id'] === 'string') checkUrlValues('@id', value['@id'], block.issues);
    if (typeof value['@id'] === 'string' && Object.keys(value).some((key) => key !== '@id' && key !== '@context')) {
      ids.add(value['@id']);
    }
    if (typeof value['@id'] === 'string' && Object.keys(value).every((key) => key === '@id' || key === '@context')) {
      if (!types.length) checkUrlValues('@id', value['@id'], block.issues);
      references.push(value['@id']);
    }

    for (const [key, child] of Object.entries(value)) {
      if (key === '@context') continue;
      const isGraph = key === '@graph';
      walk(child, context, hasContext, depth + 1, isGraph || (depth === 0 && Array.isArray(root)));
    }
  }

  walk(root, null, false, 0, true);
  if (!sawContext) block.issues.push(issue('ERROR', 'missing-context', 'No @context was found in this JSON-LD block.'));
  if (!typedCount) block.issues.push(issue('WARN', 'no-typed-entities', 'No objects with @type were found in this JSON-LD block.'));
  for (const ref of references) {
    if (!ids.has(ref)) block.issues.push(issue('INFO', 'unresolved-id', `@id reference ${ref} is not defined on this page; it may be an external entity.`));
  }
  return { ids, references };
}

function candidateFeatures(entity, features, vocabulary, selectedFeature) {
  const types = entity.types;
  return features.filter((feature) => {
    if (selectedFeature && selectedFeature !== feature.id) return false;
    return types.some((type) => feature.types.some((featureType) => type === featureType
      || vocabulary?.isSubclass(type, featureType)));
  });
}

function topLevelDuplicates(entities) {
  const byType = new Map();
  for (const entity of entities.filter((item) => item.topLevel)) {
    for (const type of entity.types) byType.set(type, [...(byType.get(type) ?? []), entity]);
  }
  for (const [type, group] of byType) {
    if (group.length > 1) {
      for (const entity of group) entity.issues.push(issue('WARN', 'duplicate-top-level-type', `Multiple top-level entities use @type ${type}.`));
    }
  }
}

function relationshipAllowed(typeNames, domains, vocabulary) {
  if (!domains.length) return true;
  return typeNames.some((type) => domains.some((domain) => type === domain || vocabulary.isSubclass(type, domain)));
}

const FALLBACK_RANGES = {
  datePublished: ['Date', 'DateTime'], dateModified: ['Date', 'DateTime'], dateCreated: ['Date', 'DateTime'],
  uploadDate: ['Date', 'DateTime'], datePosted: ['Date', 'DateTime'], validThrough: ['Date', 'DateTime'],
  startDate: ['Date', 'DateTime'], endDate: ['Date', 'DateTime'], priceValidUntil: ['Date'],
  duration: ['Duration'], totalTime: ['Duration'], cookTime: ['Duration'], prepTime: ['Duration'],
  thumbnailUrl: ['URL'], contentUrl: ['URL'], embedUrl: ['URL'], sameAs: ['URL'],
};

function checkVocabEntity(entity, vocabulary) {
  if (!vocabulary) {
    for (const [key, value] of Object.entries(entity.data)) {
      const prop = localKey(key);
      if (prop) checkTypedFormat(prop, value, FALLBACK_RANGES[prop] ?? [], entity.issues, null);
    }
    return;
  }
  for (const type of entity.types) {
    if (!vocabulary.types.has(type)) {
      entity.issues.push(issue('ERROR', 'unknown-type', `Unknown schema.org type ${type}.${caseSuggestion(type, vocabulary.types)}`));
    }
  }
  const types = entity.types.filter((type) => vocabulary.types.has(type));
  for (const [key, value] of Object.entries(entity.data)) {
    const prop = localKey(key);
    if (!prop) continue;
    const definition = vocabulary.properties.get(prop);
    if (!definition) {
      entity.issues.push(issue('ERROR', 'unknown-property', `Unknown schema.org property ${key}.${caseSuggestion(prop, vocabulary.properties.keys())}`));
      continue;
    }
    if (types.length && !relationshipAllowed(types, definition.domain, vocabulary)) {
      entity.issues.push(issue('WARN', 'property-domain', `Property ${prop} is not listed for @type ${types.join(', ')} in the schema.org domainIncludes.`));
    }
    checkTypedFormat(prop, value, definition.range, entity.issues, vocabulary);
  }
}

const KNOWN_ENUMS = new Set([
  'BackOrder', 'Discontinued', 'InStock', 'InStoreOnly', 'LimitedAvailability', 'OnlineOnly',
  'OutOfStock', 'PreOrder', 'PreSale', 'SoldOut', 'NewCondition', 'UsedCondition',
  'DamagedCondition', 'RefurbishedCondition', 'EventCancelled', 'EventMovedOnline',
  'EventPostponed', 'EventRescheduled', 'EventScheduled', 'StrikethroughPrice', 'ListPrice',
  'FullTime', 'PartTime', 'Contractor', 'Temporary', 'Intern', 'Volunteer', 'PerDiem', 'Other',
]);

function isEnumRange(ranges, vocabulary) {
  return ranges.some((range) => range === 'Enumeration' || vocabulary?.isSubclass(range, 'Enumeration'));
}

function checkTypedFormat(property, rawValue, ranges, issues, vocabulary) {
  const values = rawValue === null ? [null] : asArray(rawValue);
  for (const value of values) {
    // Only enforce a format when every allowed range uses it; e.g. merchantReturnDays also accepts Integer and unitCode accepts Text.
    const only = (allowed) => ranges.length > 0 && ranges.every((range) => allowed.includes(range));
    const dateExpected = only(['Date', 'DateTime']);
    const durationExpected = only(['Duration']);
    const urlExpected = (ranges.includes('URL') && !ranges.includes('Text')) || ['url', 'image', 'logo', 'item'].includes(property);
    if (property === 'price' && (typeof value !== 'string' && typeof value !== 'number' || !/^(?:\d+)(?:\.\d+)?$/.test(String(value)))) {
      issues.push(issue('ERROR', 'invalid-price', 'price must be numeric, use a period as the decimal separator, and contain no currency symbols or thousands separators.'));
      continue;
    }
    if (property === 'priceCurrency' && (typeof value !== 'string' || !/^[A-Z]{3}$/.test(value))) {
      issues.push(issue('ERROR', 'invalid-currency', 'priceCurrency must be a three-letter uppercase ISO 4217 code.'));
      continue;
    }
    if (dateExpected && typeof value !== 'string') {
      issues.push(issue('ERROR', 'invalid-date', `${property} must be an ISO 8601 date or date-time string.`));
      continue;
    }
    if (durationExpected && typeof value !== 'string') {
      issues.push(issue('ERROR', 'invalid-duration', `${property} must be an ISO 8601 duration string.`));
      continue;
    }
    if (value === null || value === undefined || typeof value === 'object') {
      if (urlExpected) {
        if (typeof value?.['@id'] === 'string') checkUrlValues(property, value['@id'], issues);
        else if (!(value && typeof value === 'object' && value['@type']
          && ['image', 'logo', 'item'].includes(property))) {
          issues.push(issue('ERROR', 'relative-url', `${property} must be an absolute http(s) URL${property === 'image' || property === 'logo' || property === 'item' ? ' or a typed schema.org object' : ''}.`));
        }
      }
      continue;
    }
    if (dateExpected && typeof value === 'string') {
      if (ranges.includes('DateTime') && /T/.test(value)) {
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.test(value)
          || !validIsoDate(value.slice(0, 10)) || Number.isNaN(Date.parse(value))) {
          issues.push(issue('ERROR', 'invalid-datetime', `${property} must be an ISO 8601 DateTime.`));
        } else if (!/(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
          issues.push(issue('WARN', 'datetime-timezone', `${property} is a DateTime without a timezone offset.`));
        }
      } else if (!validIsoDate(value)) {
        issues.push(issue('ERROR', 'invalid-date', `${property} must be an ISO 8601 date (YYYY-MM-DD).`));
      }
    }
    if (durationExpected && !/^P(?:\d+W|(?=\d|T\d)(?:\d+Y)?(?:\d+M)?(?:\d+D)?(?:T(?:\d+H)?(?:\d+M)?(?:\d+(?:\.\d+)?S)?)?)$/.test(value)) {
      issues.push(issue('ERROR', 'invalid-duration', `${property} must be an ISO 8601 duration, such as PT1H30M.`));
    }
    if (urlExpected && typeof value === 'string') {
      checkUrlValues(property, value, issues);
    }
    if (isEnumRange(ranges, vocabulary) || ['availability', 'itemCondition', 'eventStatus', 'returnPolicyCategory'].includes(property)) {
      if (typeof value === 'string') {
        const validUrl = /^https?:\/\/schema\.org\/[A-Za-z][A-Za-z0-9]*$/.test(value);
        const validShort = KNOWN_ENUMS.has(value) || Boolean(vocabulary?.types.has(value) && vocabulary.isSubclass(value, 'Enumeration'));
        if (!validUrl && !validShort) issues.push(issue('WARN', 'unknown-enum', `${property} value ${value} is not a known schema.org enumeration URL or short name.`));
      }
    }
  }
}

function validIsoDate(value) {
  const match = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= maxDay;
}

function checkUrlValues(property, value, issues) {
  if (!absoluteHttpUrl(value)) issues.push(issue('ERROR', 'relative-url', `${property} must be an absolute http(s) URL; got ${JSON.stringify(value)}.`));
}

function checkOfferRequirements(entity, feature, issues) {
  if (!['product-snippet', 'merchant-listing'].includes(feature.id)) return;
  const offers = valuesAtPath(entity.data, ['offers']).flatMap(asArray).filter((value) => value && typeof value === 'object');
  if (!offers.length) return;
  for (const offer of offers) {
    const types = valueTypes(offer);
    const isAggregate = types.includes('AggregateOffer');
    if (feature.id === 'merchant-listing' && isAggregate) {
      issues.push(issue('ERROR', 'merchant-offer-type', 'Merchant listing offers must use Offer, not AggregateOffer.'));
    }
    if (isAggregate) {
      for (const required of ['lowPrice', 'priceCurrency']) {
        if (!hasValue(offer, required)) issues.push(issue('ERROR', 'missing-required-offer', `AggregateOffer is missing required ${required}.`));
      }
    } else if (!hasValue(offer, 'price|priceSpecification.price')) {
      issues.push(issue('ERROR', 'missing-required-offer', 'Offer is missing price or priceSpecification.price.'));
    }
    if (feature.id === 'merchant-listing') {
      const priceValues = valuesAtPath(offer, ['price']).concat(valuesAtPath(offer, ['priceSpecification', 'price']));
      for (const price of priceValues) {
        if (Number(price) <= 0) issues.push(issue('ERROR', 'merchant-price-positive', 'Merchant listing offer price must be greater than zero.'));
      }
    }
  }
}

function checkBreadcrumb(entity, issues) {
  if (!entity.types.includes('BreadcrumbList')) return;
  const items = asArray(entity.data.itemListElement).filter((item) => item && typeof item === 'object');
  if (items.length < 2) issues.push(issue('ERROR', 'breadcrumb-too-short', 'BreadcrumbList must contain at least two ListItems.'));
  items.forEach((item, index) => {
    if (item.position === undefined || item.position === null || item.position === '') {
      issues.push(issue('ERROR', 'breadcrumb-position', `Breadcrumb ListItem ${index + 1} is missing position.`));
    }
    const itemHasName = item.item && typeof item.item === 'object' && typeof item.item.name === 'string' && item.item.name !== '';
    if (!item.name && !itemHasName) issues.push(issue('ERROR', 'breadcrumb-name', `Breadcrumb ListItem ${index + 1} needs name or a named Thing in item.`));
    if (index < items.length - 1 && !item.item) issues.push(issue('ERROR', 'breadcrumb-item', `Breadcrumb ListItem ${index + 1} needs item; only the last item may omit it.`));
  });
}

function checkFeature(entity, feature) {
  const target = entity.issues;
  // Organization and site-name markup describe the site itself; nested publishers or organizers are not candidates.
  if (!entity.topLevel && ['organization', 'site-name'].includes(feature.id)) return;
  if (feature.status === 'retired') {
    target.push(issue('WARN', 'retired-feature', `${feature.name} is no longer shown as a Google rich result (retired ${feature.retired}).`));
  } else {
    for (const required of feature.required ?? []) {
      if (feature.id === 'job-posting' && required === 'jobLocation'
        && entity.data.jobLocationType === 'TELECOMMUTE'
        && hasValue(entity.data, 'applicantLocationRequirements')) continue;
      if (!hasValue(entity.data, required)) {
        target.push(issue('ERROR', 'missing-required', `${feature.name} is missing required ${required}.`));
      }
    }
    for (const group of feature.requiredOneOf ?? []) {
      if (!group.some((candidate) => hasValue(entity.data, candidate))) {
        target.push(issue('ERROR', 'missing-required-one-of', `${feature.name} requires one of: ${group.join(', ')}.`));
      }
    }
    for (const recommended of entity.topLevel ? feature.recommended ?? [] : []) {
      if (!hasValue(entity.data, recommended)) {
        target.push(issue('WARN', 'missing-recommended', `${feature.name} is missing recommended ${recommended}.`));
      }
    }
    checkOfferRequirements(entity, feature, target);
  }
  for (const note of feature.notes ?? []) target.push(issue('INFO', 'google-note', note));
}

function decodeEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const hex = code[1]?.toLowerCase() === 'x';
      const number = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      try { return Number.isFinite(number) ? String.fromCodePoint(number) : whole; } catch { return whole; }
    }
    return named[code.toLowerCase()] ?? whole;
  });
}

function visibleText(html) {
  return decodeEntities(html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizedText(text) {
  return text.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}.:-]+/gu, '');
}

function looseVisibleMatch(value, text, property) {
  let needle = String(value).trim();
  if (property === 'startDate' && needle.includes('T')) needle = needle.split('T')[0];
  if (!needle) return true;
  if (text.toLocaleLowerCase().includes(needle.toLocaleLowerCase())) return true;
  const normalizedNeedle = normalizedText(needle);
  return normalizedNeedle.length > 0 && normalizedText(text).includes(normalizedNeedle);
}

function checkVisible(entity, text) {
  if (!text) return;
  for (const property of ['name', 'headline', 'price', 'ratingValue', 'startDate']) {
    for (const value of valuesAtPath(entity.data, [property])) {
      if ((typeof value === 'string' || typeof value === 'number') && !looseVisibleMatch(value, text, property)) {
        entity.issues.push(issue('WARN', 'visible-content-heuristic', `Heuristic: ${property} value ${JSON.stringify(value)} was not found in visible page text.`));
      }
    }
  }
}

function createReport(source) {
  return { source, summary: { errors: 0, warnings: 0, infos: 0 }, issues: [], blocks: [], exitCode: 0 };
}

function finalizeReport(report) {
  const allIssues = [...report.issues];
  for (const block of report.blocks) {
    allIssues.push(...block.issues);
    for (const entity of block.entities) allIssues.push(...entity.issues);
  }
  report.summary = {
    errors: allIssues.filter((item) => item.severity === 'ERROR').length,
    warnings: allIssues.filter((item) => item.severity === 'WARN').length,
    infos: allIssues.filter((item) => item.severity === 'INFO').length,
  };
  report.exitCode = report.summary.errors ? 1 : 0;
  return report;
}

function printReport(report) {
  const lines = [`JSON-LD check: ${report.summary.errors} error(s), ${report.summary.warnings} warning(s), ${report.summary.infos} info message(s)`];
  const printIssues = (label, items) => {
    if (!items.length) return;
    lines.push('', label);
    for (const item of items) lines.push(`  ${item.severity}: ${item.message}`);
  };
  printIssues('Input', report.issues);
  for (const block of report.blocks) {
    lines.push('', `Block ${block.index}`);
    printIssues('  Block issues', block.issues);
    for (const entity of block.entities) {
      const types = entity.types.join(', ');
      const id = entity.id ? ` — ${entity.id}` : '';
      lines.push('', `  Entity ${entity.index}: ${types}${id}`);
      if (!entity.issues.length) lines.push('    No issues.');
      else for (const item of entity.issues) lines.push(`    ${item.severity}: ${item.message}`);
    }
  }
  if (!report.blocks.length && !report.issues.length) lines.push('No application/ld+json blocks found.');
  console.log(lines.join('\n'));
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }

  let requirements;
  try {
    requirements = JSON.parse(await readFile(REQUIREMENTS_PATH, 'utf8'));
  } catch (error) {
    console.error(`Unable to read Google requirements data: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  if (options.feature && !requirements.features.some((feature) => feature.id === options.feature)) {
    console.error(`Unknown feature: ${options.feature}\n${usage()}`);
    process.exitCode = 2;
    return;
  }

  let input;
  try {
    input = await loadInput(options.input);
  } catch (error) {
    console.error(`Could not read input: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  const report = createReport(options.input);
  let vocabulary;
  try {
    vocabulary = await loadVocabulary(options, report.issues);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }
  const blocks = extractBlocks(input);
  const htmlForCompare = options.compareVisible && (input.kind === 'html-file' || input.kind === 'url')
    ? visibleText(input.text)
    : null;

  if (!blocks.length) report.issues.push(issue('WARN', 'no-jsonld-blocks', 'No application/ld+json blocks were found.'));

  for (const sourceBlock of blocks) {
    const block = { index: sourceBlock.index, issues: [], entities: [] };
    report.blocks.push(block);
    let root;
    try {
      root = JSON.parse(sourceBlock.text);
    } catch (error) {
      block.issues.push(issue('ERROR', 'invalid-json', `Invalid JSON-LD in block ${sourceBlock.index}: ${error.message}`));
      continue;
    }

    walkEntities(root, block);
    for (const entity of block.entities) {
      checkVocabEntity(entity, vocabulary);
      const features = candidateFeatures(entity, requirements.features, vocabulary, options.feature);
      for (const feature of features) checkFeature(entity, feature);
      checkBreadcrumb(entity, entity.issues);
      if (htmlForCompare !== null) checkVisible(entity, htmlForCompare);
    }
  }

  topLevelDuplicates(report.blocks.flatMap((block) => block.entities));
  finalizeReport(report);
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else printReport(report);
  process.exitCode = report.exitCode;
}

await main();
