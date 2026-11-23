# Schema Markup evals

`evals.json` is a small manual prompt set for checking whether the schema-markup
skill changes agent behavior in the intended ways. It is not an automated test
suite and does not require network access or a specific model.

## Run manually

1. Start a fresh agent session in the same repository for each prompt. Keep model,
   tools, repository state, and any supplied `files` fixture the same between
   comparisons.
2. For the **with-skill** run, make the `schema-markup` skill available and send
   the eval's `prompt`. If `files` is present, create those fixture files in a
   disposable worktree/session or attach them as input; do not overwrite a real
   project file.
3. For the **without-skill** run, use a fresh session with the skill unavailable
   or not loaded, then send the identical prompt and fixture. Do not mention the
   expected answer to either run.
4. Compare both responses against every `expected_behavior` and `must_not`
   assertion. Record pass/fail per assertion, include a short evidence quote,
   and note any differences in safe implementation, caveats, or validation
   claims. Do not score by exact wording or require identical code formatting.
5. Repeat a prompt if the result may be a sampling accident. Keep the original
   responses and model/tool setup alongside the comparison.

Pay particular attention to retired/restricted Google features, visible-content
consistency, safe JSON-LD serialization, honest validator reporting, and cases
where the correct response is not to add markup.
