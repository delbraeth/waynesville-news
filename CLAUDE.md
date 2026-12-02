# Waynesville News — notes for Claude

Astro site for https://waynesville.news. Cloudflare deploys `main` on every push.

## Merging (editor's standing instruction, 2026-11-16)
- **Simple additions: merge straight away.** Work on a `claude/` branch, run `npm run build`, open the PR, then mark it ready and merge it yourself, and check the change on the live site. This covers events, directory listings, Community organizations, resource entries, new audio opener lines (`src/data/day-bites.json`: `fixed` dates and `pool` lines, true and sourced), and small fact fixes to them.
- **Open a PR and wait for the editor** for anything else: code or layout changes, edits to a published brief or story, anything that posts outward (Facebook breaking news, newsletter), and deleting content.
- The scheduled daily-brief routine has its own rules (push only to `claude/daily`). This section doesn't change them.

## Editor's note for one edition
- **Monday, Nov. 30, 2026 brief (editor, 2026-11-30):** lead item 1 is the Wayne Local Community Levy Listening Session (Monday, Dec. 7, 6 p.m., Performing Arts Center lobby), unless something clearly bigger breaks overnight, such as a school delay or closing. The audio script's "Our top story" paragraph follows it. Facts still come from the sources as usual (the district's newsletter and Weekly Update; see the event in `src/data/events.json`). Ignore this note on any other date.
- **Wednesday, Dec. 2, 2026 brief (editor, 2026-12-01):** follow up Tuesday's data center item. Per WCPO, the Warren County commissioners held the 60-day review of the temporary data center moratorium on Dec. 1 and adopted no new regulations; the moratorium stays in effect in Franklin, Turtlecreek, Union, Harlan and Washington townships, where the county controls zoning, and is not a countywide ban. Commissioners plan to keep reviewing regional water studies, zoning standards and how neighboring communities handle data centers, and to hold another work session before February; they said no data centers are on the way. Make it lead item 2, or the Local government item if the day is busy, and attribute it to WCPO with a link: https://www.wcpo.com/news/local-news/in-your-community/warren-county/warren-county-data-center-moratorium-remains-in-place-following-review . Use only those facts; don't add a size threshold, an end date or a water-study status. The audio matches the brief. The Lebanon dry run (STEP 9) uses it too, noting Turtlecreek Township is covered. Ignore this note on any other date.

## Where things go
- **Events:** `src/data/events.json`. Notes are written for readers, with no process notes. Add `"local": true` for a Waynesville event held elsewhere. For sign-ups, use `"registrationUrl"` plus `"signup": {"required": true}`.
- **Flyers and graphics:** convert to WebP with metadata stripped (`convert in -strip -quality 80 public/images/events/<date>-<slug>.webp`), then point the event's `source` at it.
- **Businesses:** edit `src/data/directory-manual.json`, then run `npm run refresh:directory -- --manual-only`. Never hand-edit `directory.json`. Show hours only when the owner confirmed them (`hours` + `hoursChecked`).
- **Clubs and nonprofits:** `src/data/organizations.json`. **Hotlines and services:** `src/data/resources.json`.
- **Reader holiday photos:** `src/data/holiday-photos.json`, shown on /holiday-lights/photos/. Add a photo only when the editor sends it as approved. Rules are in the file's `_note`: ZIP 45068, the submitter's own home or business, family-appropriate, no faces or readable house numbers, and never a street or address (a town or neighborhood like Corwin or Lytle is fine, in `place`). A home photo may carry the submitter's own short greeting ("Happy holidays from the Smiths"). Convert with `convert in -strip -auto-orient -resize 1600x1600\> -quality 80 public/images/holiday-photos/<YYYY>-<slug>.webp`.
- **Christmas Eve services:** an optional `christmasEve` on the church in `src/data/churches.json` (format in its `_note`). Shown on /holiday-lights/christmas-eve/ and the church's entry; the tab appears once one church has this year's services.
- **Audio opener lines:** `src/data/day-bites.json`. `fixed` holds MM-DD lines and `pool` holds everyday lines, optionally `{"text", "months"}`. Preview with `node scripts/day-bite.mjs <date> <days>`.
- **Breaking news to Facebook:** a story in `src/content/stories/` with `breaking: true` and `breakingAt`. See DEPLOY.md §6.
- **Feature stories to Facebook** (previews, profiles, anything not urgent): `feature: true` (optional `featureAt`) instead of `breaking`, for a dark "Feature" graphic and no "BREAKING" caption. See DEPLOY.md §6.

## What We Do Wednesday
Every Wednesday the brief spotlights one Waynesville News feature, from the rotation in `src/data/what-we-do.json` (Holiday Lights first on Dec. 2, 2026; Churches pinned to Dec. 16). The draft adds a `## What We Do Wednesday` section with an editor note naming the feature and where to find a current detail. Write 2–4 sentences for readers: start with the feature's name in bold, give one concrete detail from that day's data, and link it. Facts only. To change the order, reorder `items`; to fix a date, add `"on": ["YYYY-MM-DD"]`.

## Daily audio script (`src/content/audio/<date>.txt`)
The video makes one slide per paragraph and shows the brief's own text while the script is read, so the two have to match.
- **One paragraph per topic, in this order:** opening, weather, the three lead items in the brief's order, schools, local government, roads (when there's road news), events or around town, on Wednesdays the What We Do Wednesday paragraph, then the sign-off.
- **Cue each paragraph:** the weather paragraph opens with the forecast ("It's a mostly sunny start, with a high near 50"). The first lead opens "Our top story:". Section paragraphs open "In schools,", "In local government,", "On the roads," and "Looking ahead," or "Around town,". The Wednesday feature opens "This week's What We Do Wednesday:" and ends with its spoken link ("waynesville dot news slash holiday lights").
- **Leads match the brief:** each lead paragraph covers the same facts as its lead item, and nothing more. Put a fact in both or in neither; for example, don't tuck the forecast into an unrelated lead. A story that takes more than about four spoken sentences needs a lead item of three or more sentences, so its slide doesn't sit half empty.
- **Length is a guide, not a limit:** about 2½–3 minutes (roughly 2,400–3,000 characters). Quality comes first: say what the day needs, clearly. `make-audio` hard-caps the whole episode at `maxChars` in `src/data/audio.json`; the What We Do Wednesday paragraph has room reserved, so it is never trimmed.
- **Write for the ear:** no links, parentheses, abbreviations or bracketed tags. Pauses between paragraphs are added automatically (`paragraphPause` in `src/data/audio.json`).
- **Check before calling it done:** after the audio and video are made, listen and look. If the video gate stops a render, fix the script or brief and say what happened.

## Always
- Quality first. A run that finished isn't done: read, watch or listen to what goes out (brief, email, audio, video) and fix it, or hold it and say why, before calling it done. Say plainly what you couldn't test.
- Facts only, each one verified on the organization's own page or a source the editor sends. Never invent details.
- Never name private individuals or children. Use only public organizational contacts.
- Public officials and public figures are fine to name (editor, 2026-12-02): elected and appointed officials, city, county, township and school staff in their public roles, and people a public body or a source the editor sends names in a public context, such as someone a council is honoring. Use names as the source gives them. Don't trim newsworthy details out of caution; leave out only what the privacy rules here exclude.
