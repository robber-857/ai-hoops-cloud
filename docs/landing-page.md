# Apex Sport AI homepage · In Focus V3

The approved landing page at `/` is the In Focus vertical edition. The reference was the final local preview on port 4184, after removal of the automatic tour, downward arrows and numbered section rail. Its standalone HTML had SHA-256 `e021d7572ff7b3bcc87d825f5251604300f10c2354e4bdd270574e591fb8d1d2`. The deployed page carries `data-landing-version="in-focus-v3"` and uses the same artwork, models, camera choreography and bilingual copy. The production build has no dependency on the preview server.

## Source

- [Homepage](../web/src/app/page.tsx) and [server-rendered sections](../web/src/app/AcademyLanding.tsx)
- [Language, lifecycle and animation](../web/src/app/_landing/) and [local assets and font licenses](../web/public/in-focus/)
- [Guest language and authentication flow](../web/e2e/guest-language.spec.ts)

The six scenes are the arena, training library, shot analysis, example report, academy court and portal. Both login links open the same site's `/auth/login`. A guest's language follows them through login and registration. Signed-in users retain account preferences. The training report and AI Coach example use illustrative content. There is no submission or live analysis on the public page.

## Release checks

Use the [web release process](deployment.md) for the current production branch. Verify `/` on desktop, phone and tablet. Scroll forward and backward, navigate via the header, switch drills, scrub the shot, change the sample question, rotate the court and open the portal. Check keyboard access, reduced motion, stills without WebGL and language persistence. The page should keep native vertical scrolling and initially silent audio.
