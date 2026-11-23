# Writing JSON-LD

For complete, validated templates, start from [`../assets/examples/`](../assets/examples/). This file covers only the rules that commonly cause errors.

## Placement

- Use `<script type="application/ld+json">` in `<head>` or `<body>`, with `"@context": "https://schema.org"`.
- Google reads JSON-LD injected by JavaScript if it is in the rendered DOM. For `Product` markup, Google recommends the initial HTML, because JavaScript-generated markup can make Shopping crawls less frequent and less reliable.
- When a page has several entities, use one `@graph` and link them by `@id` (page URL plus a fragment, such as `https://example.com/#organization`) instead of repeating them.

## Value formats

| Value | Format | Example |
| --- | --- | --- |
| Date / DateTime | ISO 8601. Add a time zone offset to DateTime values; Google otherwise assumes Googlebot's time zone | `2026-11-20`, `2026-11-20T08:00:00+01:00` |
| Duration | ISO 8601 duration | `PT1H30M` |
| URL | Absolute URL | `https://example.com/page` |
| Price and currency | `priceCurrency` as a three-letter ISO 4217 code. `price` as a number or numeric string with `.` as the decimal separator, no thousands separators or currency symbols | `"priceCurrency": "NOK"`, `"price": 1299.00` |
| Enumerations | Full schema.org URL is the clearest form (Google also accepts short names such as `InStock` for availability) | `https://schema.org/InStock` |
| Country | ISO 3166-1 alpha-2 recommended (schema.org also allows alpha-3 or a country name) | `NO` |
| Language | BCP 47 | `nb-NO` |

## Common mistakes

- Invalid JSON: trailing commas, comments, unescaped or typographic quotes.
- Wrong case in types or properties (`article`, `datepublished`). schema.org names are case-sensitive.
- A property on a type that does not accept it.
- Relative URLs, or images blocked by `robots.txt` or behind a login.
- Values that differ from the visible page (prices, ratings, dates, names).
- Self-serving reviews: `Review` or `AggregateRating` written by a business about itself on `LocalBusiness` or `Organization`. Such pages are not eligible for review star rich results.
- Duplicate or conflicting blocks, for example from both a CMS plugin and a template.

## Rendering safely in code

Build the object from the same data as the visible content, serialize it with `JSON.stringify`, and escape `<` so a value containing `</script>` cannot break out of the element:

```tsx
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{
    __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
  }}
/>
```

For TypeScript, [`schema-dts`](https://github.com/google/schema-dts) provides schema.org types (it is not an officially supported Google product).
