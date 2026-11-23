# Validating structured data

Run three checks, in this order. Each finds problems the others miss.

| Check | What it verifies | What it does not verify |
| --- | --- | --- |
| Local script (`scripts/check-jsonld.mjs`) | JSON syntax, schema.org types and properties, value formats, Google's required and recommended properties (from [`google-requirements.json`](google-requirements.json)), optional comparison with visible text | Rendering by Google, crawlability, every Google rule |
| [Schema Markup Validator](https://validator.schema.org/) | Syntax and vocabulary for JSON-LD, Microdata, and RDFa, regardless of search engine | Google eligibility |
| [Google Rich Results Test](https://search.google.com/test/rich-results) | Google rich result eligibility, using the page as rendered by the Google-InspectionTool crawler (smartphone by default) | Types Google does not support |

## 1. Local script

Requires Node.js 18 or later; no dependencies. Run from the skill directory, or use the script's full path:

```bash
node scripts/check-jsonld.mjs https://example.com/page --compare-visible
node scripts/check-jsonld.mjs page.html --compare-visible
node scripts/check-jsonld.mjs markup.json
curl -s http://localhost:3000/page | node scripts/check-jsonld.mjs -
```

Options:

- `--json`: machine-readable output (`summary`, `issues`, and `blocks` with per-entity issues).
- `--feature <id>`: check only one Google feature, such as `merchant-listing`.
- `--compare-visible`: for HTML or URL input, warn when values such as `name`, `headline`, `price`, `ratingValue`, and `startDate` do not appear in the visible text. This is a heuristic; confirm mismatches by reading the page.
- `--vocab <path>` / `--no-vocab`: the script downloads the schema.org vocabulary once and caches it in the system temp directory. Use `--no-vocab` offline; format and Google checks still run.

Exit code `1` means errors were found, `2` means the input could not be read, and `0` means no errors. Fix all errors; treat warnings for missing recommended properties as suggestions to apply only when the page shows that information.

The script does not execute JavaScript. For client-rendered markup, pass the rendered HTML (for example, saved from the browser) instead of the URL.

## 2 and 3. Online validators

Both tools are interactive web apps, and neither one's official documentation describes a public API. Use browser automation when available; see [browser-validation.md](browser-validation.md) for steps, observed labels, and the fallback when automation is unavailable or blocked.

- URL tests need a publicly reachable page. For local work, use a preview deployment or a public tunnel, and make sure authentication and `robots.txt` do not block it. Otherwise, paste the rendered HTML into code mode.
- In the Rich Results Test, errors make an item ineligible; warnings are missing recommended properties or other suggestions, and the item is still valid.
- A valid result means the page is eligible, not that Google will show a rich result. Some features are only available in certain regions and languages.

Source: [Rich Results Test help](https://support.google.com/webmasters/answer/7445569).

## After launch

Use the rich result reports and the URL Inspection tool in Google Search Console to monitor indexed pages.

## Reporting template

Report each check separately, and say "not run" instead of guessing:

```
Types: Article, BreadcrumbList, Organization
Local check: 0 errors, 2 warnings (missing recommended "sameAs", "alternateName")
Schema Markup Validator: 0 errors, 0 warnings
Rich Results Test: Articles valid, Breadcrumbs valid; 1 warning (missing "image")
Not verified: markup on pages behind login
```
