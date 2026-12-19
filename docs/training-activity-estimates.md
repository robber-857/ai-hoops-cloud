# Timed plans and training energy

## Coach workflow

In Plans, enter sets, optional repetitions per set and active minutes and seconds **per set**. For as many burpees as possible in a minute, enter 3 sets, leave repetitions empty and enter 60 seconds. The session will start with 3 active minutes. Blank sets count as one. Time excludes rest. A repetition target alone leaves time unknown until the coach records it.

The session uses total active time across all sets. Adjust it for the work actually completed, then confirm participation. For partial attendance, record each player's own time. Open **Activity notes & energy estimate** to override the standard or intensity, or turn estimation off for an item. An unknown estimate leaves a gap in the subtotal. Zero participation contributes zero.

To update an older report, open **Previous sessions**, select **Open lesson**, and use **Match activities and save a new version** where standards are missing. Review the new preview and publish it. Older published records remain frozen. Republishing sends a new notification to the players.

## References and matching

The catalog in `server/app/config/exercise_activities.json` contains English and Chinese names, aliases, assessment templates and shared source entries. A whole-name match takes priority over a linked template. The app removes common set/time annotations and handles case, spacing and hyphens. The plan editor checks local matches only.

The estimate uses each player's participating minutes and measurements available on or before the session date. [NCCOR youth references](https://www.nccor.org/tools-youthcompendium/how-to-use/) use age-specific METy and the calculated basal metabolic rate. Where a youth reference does not apply, the existing general approximation uses a [2024 Compendium](https://pacompendium.com/conditioning-exercise/) MET baseline and a single product intensity factor. Moderate uses the baseline, low uses 0.8 and high uses 1.15. Youth values receive no additional factor. Generic and similar-activity estimates are labeled. Estimates include resting expenditure during the recorded time.

## Optional online lookup

On an authorized lesson save, an unmatched activity with positive time may trigger a [Responses API web search](https://developers.openai.com/api/docs/guides/tools-web-search). The server uses the existing `TRAINING_ASSISTANT_OPENAI_API_KEY` and `TRAINING_ASSISTANT_MODEL`. Keep personal details out of exercise names. Only a screened exercise label and public reference choices are sent. The server excludes roster names it recognizes, contact patterns, measurements, notes and player records. Free-text screening cannot identify every personal name.

The provider can only suggest a known reference category. A completed search must include the matching Compendium page, and the returned activity identifier must agree with the local table. The server calculates calories locally for each player.

## Shared exercise names

Saving a lesson adds verified matches to `exercise_activity_aliases` in the same transaction. Plans, new sessions, session edits and unpublished previews check the shared aliases after built-in names and templates. Every coach can reuse an alias across classes, deployments and workers, even with online search disabled. The editor identifies these as saved approximate matches. Reports retain the original web attribution. A changed or removed reference cannot be reused until verified again.

The table stores a digest of the normalized name, the standard activity code, the verified reference number and URL, and the time it was saved. It omits free text, coach and player details, intensity and calories. Case, spaces, width and hyphens follow the catalog's name normalization. A manual selection or opting out only affects the individual exercise. Failed searches create no shared entry.

The search budget per backend process is 40 uncached requests per coach per hour, with four concurrent requests shared across coaches. A session save waits up to 16 seconds for the batch. The in-memory cache holds up to 512 results for 24 hours on success and 60 seconds on failure. Worker restarts clear these limits and caches. Shared database aliases have no time limit. If two workers look up a new exercise before the first save commits, both can search. The database keeps one mapping. When no saved match exists, missing credentials, unsupported tools, timeouts, exhausted budgets and uncertain matches leave the activity unestimated. Saving a new version can retry, or a coach can choose a standard manually.

## Release checks

From `server/`, run `python -m tools.eval_activity_lookup --live` to check one synthetic exercise with the deployed assistant key. It verifies a local miss, a sourced web match, three active minutes and the rounded estimate without reading or writing any player data. This makes one billable request. Omit `--live` for the offline preflight.

Apply migration `20261219_0018` for the shared aliases. It adds the two previously verified names “Two handed kettlebell swings” and “Dumbbell Turkish get-up”. The live evaluation command tests the provider directly in a separate process and bypasses the saved aliases. Plan and session fields are stored in existing JSON columns. Older `duration_minutes` values remain totals. New plans also carry integer `seconds_per_set`, and the server verifies the total. Published reports stay unchanged.

Use a test class with a measured player. Verify 3 × 60 seconds for burpees, 2 × 1 minute 15 seconds for squat jumps and 3 × 20 seconds for box jumps. Confirm the draft starts with 6 minutes 30 seconds total. Check that reducing personal participation reduces only that player's estimate. In a key-enabled test environment, try one unfamiliar exercise name and check its source or the unestimated state before publishing. This last check can incur a provider fee.
