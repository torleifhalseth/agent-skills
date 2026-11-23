# Browser validation workflow

Use both validators: the Schema Markup Validator checks schema.org syntax and
vocabulary, while Google's Rich Results Test checks eligibility for Google
features. A pass in one is not a pass in the other. Run the tests on the final
rendered page or markup, not an earlier draft.

## Schema Markup Validator

The validator's interface follows the browser language. The labels below were
observed in Norwegian, with English meanings in parentheses; find the
equivalent tab, field, and button by role in other languages.

Open <https://validator.schema.org/> in a browser. For a live, publicly
accessible page, use the **Hent nettadresse** (Fetch URL) tab and enter its
canonical URL in **Skriv inn en nettadresse** (Enter a URL). For markup that is
not deployed, choose **Kodebit** (Code snippet), paste the JSON-LD or rendered
HTML into **Lim inn koden** (Paste code), and select **Kjør test** (Run test).
If the form isn't open, choose **Kjør ny test** (Run new test) first.

Wait for the result view headed **Oppdaget** (Detected). Read the totals for
errors, warnings, and items; open each item to check the extracted type,
properties, and linked `@id` entities. Fix errors, review warnings, and confirm
the expected entities were found. Test code in a `<script
type="application/ld+json">` element when checking how it will be embedded in a
page.

## Google Rich Results Test

Open <https://search.google.com/test/rich-results>. Choose the **url** tab for a
public page or the **code** tab for a rendered HTML snippet. In URL mode, enter
the canonical URL in **Enter a URL to test** and choose **test url**. In code
mode, paste the HTML containing the `<script type="application/ld+json">` block
into **Paste code to test** and choose **test code**. The default user agent is
**Google Inspection Tool smartphone**; switch to desktop only if that is the
view you intend to check.

Wait until the **Testing code** progress dialog closes and the page shows
**Test results**. The dialog says, **“This might take a minute or two.”** In the
browser run recorded below, code tests completed in a few seconds, but wait for
the result page rather than assuming a fixed duration. Read the total valid
items and each detected type. Open every item to distinguish errors from
non-critical issues (optional/recommended fields); fix errors and add optional
fields only when the page really supports them. A type absent from the result
may be unsupported by Google or missing/invalid in the rendered markup. The
preview can be useful when enabled, but it is not a substitute for inspecting
the item details.

## Browser automation

With Playwright MCP, use the browser navigation and accessibility-snapshot
tools to open the two URLs above, find the tab and textbox by their visible
labels/roles, enter the URL or code, submit the test, and keep taking snapshots
until the result heading and item summaries appear. Open each result item and
report the exact error/warning counts and detected types. With Chrome DevTools
MCP, use the equivalent navigate, snapshot, type, and click tools; prefer
accessible roles and visible labels over saved element references. A Playwright
script can do the same, for example by locating the **code** tab, filling the
code editor, clicking **test code**, then waiting for the **Test results**
heading and reading the result summary. Do not rely on fixed element IDs or
short sleeps; labels and references can change, and test completion is
asynchronous.

## Observed labels, access, and example results

Observed in a browser on 2026-11-23:

- The Schema Markup Validator opened in Norwegian. Its new-test dialog was
  **Test de strukturerte dataene dine**, with **Hent nettadresse** and
  **Kodebit** tabs, **Skriv inn en nettadresse**, **Lim inn koden**, and a
  **Kjør test** button. Results showed **Oppdaget** and error/warning/item
  totals. The article snippet completed in a few seconds and showed 0 errors,
  0 warnings, and 4 entries: `BreadcrumbList`, `CreativeWork`, `WebSite`, and
  `BlogPosting`. A combined product, restaurant, and event graph showed 0
  errors, 0 warnings, and all 3 types.
- Google showed **Rich Results Test**, **Does your page support rich
  results?**, **url** and **code** tabs, **Enter a URL to test**, **test url**,
  **Paste code to test**, and **test code**. Result pages used **Test results**,
  **Detected structured data**, and **valid item(s) detected**. Article code
  showed 2 valid items (`Articles` and `Breadcrumbs`). Product code showed 2
  valid items (`Product snippets` and `Merchant listings`); Product snippets
  had two optional notices for absent `review` and `aggregateRating`, which
  were intentionally not invented for the example. Local-business/event code
  showed 3 valid items (`Events`, `Local businesses`, and `Organization`).
  Initially the event had one optional `validFrom` notice; after adding a
  visible ticket on-sale date, the event result had no non-critical issue.
- Google displayed a **Sign in** link and a “protected by reCAPTCHA” frame, but
  did not require sign-in or present a CAPTCHA challenge. No consent dialog
  appeared. The code-mode tests succeeded. The Schema Markup Validator also
  completed without a consent or sign-in prompt. These are observations from
  this run, not guarantees that future sessions won't be blocked.
- The Google result page said code testing “might take a minute or two”; the
  submitted examples finished in a few seconds in this session. Code-mode
  checks did not verify that `example.com` placeholder image and ticket URLs
  resolve or are crawlable.

Google does not currently list Norway among the regions/languages supported by
its Event search experience. The test can mark syntactically complete markup
valid without guaranteeing that the feature is available in the event's
region. See the [Event feature guide](https://developers.google.com/search/docs/appearance/structured-data/event#feature-availability).

## If automation is unavailable or blocked

Do not bypass a CAPTCHA or claim a test passed when it did not run. Tell the
user which validator was blocked and why, then give these exact manual steps:

1. Open <https://validator.schema.org/>; choose the fetch-URL tab and paste
   the public canonical page URL, or the code-snippet tab and paste the rendered
   HTML/JSON-LD. Run the test, then inspect the detected items, errors,
   warnings, and each extracted item. (In a Norwegian browser the labels are
   **Hent nettadresse**, **Kodebit**, **Kjør test**, and **Oppdaget**.)
2. Open <https://search.google.com/test/rich-results>; choose **url** and paste
   the public canonical page URL, or choose **code** and paste the rendered
   HTML containing the JSON-LD `<script>`. Select **test url** or **test code**,
   wait for **Test results**, and inspect the valid-item count and each detected
   type's errors/non-critical issues.
3. Ask the user to share the result summaries if the browser remains blocked.
   Report both validators as “not run” until those results are available.

For URL tests, the page must be publicly accessible to the validator and Google;
authentication, `robots.txt`, or network restrictions can prevent a useful
fetch. Code tests check markup but do not prove that the deployed page renders
it or that its referenced URLs work.
