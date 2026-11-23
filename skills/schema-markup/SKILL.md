---
name: schema-markup
description: This skill should be used when the user asks to "add schema markup", "add structured data", "write JSON-LD", "get rich results", "fix structured data errors", "validate schema.org markup", or mentions the Schema Markup Validator (validator.schema.org) or Google Rich Results Test. Covers choosing schema.org types, writing JSON-LD that matches the page, and verifying it with a local check script and both validators.
---

# Schema Markup

Define schema.org structured data that describes the visible content of a page, then verify it. Valid schema.org markup is not the same as eligibility for Google rich results, so check both.

## Workflow

1. **Inspect the page and stack.** Identify the main entity of the page. Look for existing markup (`application/ld+json`, Microdata, RDFa) and how the project renders `<head>` content. Fix or extend existing markup instead of adding duplicates.
2. **Check the goal against current Google rules.** Read [references/types.md](references/types.md) for required and recommended properties and retired features. If the user wants a rich result Google no longer shows (for example FAQ or HowTo), say so before writing markup. Confirm details in the linked Google guide.
3. **Write JSON-LD.** Start from the matching template in [assets/examples/](assets/examples/) and follow [references/json-ld.md](references/json-ld.md) for value formats, common mistakes, and safe rendering. Include only information shown on the page; leave out recommended properties the page does not support.
4. **Generate it from data.** In apps and CMS templates, build the object from the same source data as the visible content, and escape `<` when serializing.
5. **Validate.** Follow [references/validation.md](references/validation.md):
   - Run `node scripts/check-jsonld.mjs <url|file|-> --compare-visible` and fix all errors.
   - Run the [Schema Markup Validator](https://validator.schema.org/) and the [Google Rich Results Test](https://search.google.com/test/rich-results), using browser automation when available ([references/browser-validation.md](references/browser-validation.md)).
   - Compare prices, ratings, dates, and names in the markup with the rendered page.
6. **Report.** List the types added and the result of each check. Report any check you could not run as "not run", with the steps for the user to run it.

## Rules

- Markup must match visible page content. Hidden, misleading, or mismatched markup violates Google's [structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) and can lead to a manual action.
- Do not add self-serving reviews of a business on its own `LocalBusiness` or `Organization` markup.
- Valid markup makes a page eligible, but does not guarantee a rich result. Some features are limited to certain regions and languages.
- Never claim a validator passed unless you saw the result.

## Maintenance

Google's requirements live in [references/google-requirements.json](references/google-requirements.json). To update them, check the [Search Central updates](https://developers.google.com/search/updates) and the feature guides, edit the JSON and its `lastChecked` date, then run:

```bash
node scripts/generate-types-table.mjs
node --test scripts/test-check-jsonld.mjs
```

Use the prompts in [evals/](evals/) to compare agent behavior with and without this skill.
