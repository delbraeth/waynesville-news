# Lebanon Daily Brief — dry run (STEP 9 of the "Daily Briefs" task)

**Superseded (editor, 2026-12-02):** Lebanon now publishes daily; see lebanon-daily.md.

**The separate 7:00 a.m. Lebanon routine is turned off** (editor,
2026-11-30). The Lebanon dry run now runs as STEP 9 of the "Daily Briefs"
task, after Waynesville's edition is done. The prompt below is the reference
for what that step does. Don't schedule it as its own routine again.

It runs as a dry run until the soft launch (Dec. 28, 2026 in the launch
plan): it drafts and checks a real Lebanon brief every morning, keeps it
unpublished, and pushes it to its own branch for the editor to read. Nothing
goes live and nothing is emailed or posted. For the soft launch, the publish,
email and Facebook steps get added to a new version of this prompt.
---

Lebanon Daily Brief — automated daily DRY RUN (nothing public)

Draft and check today's Lebanon brief (lebanonoh.news) and push it, unpublished, to the branch claude/lebanon-daily for the editor to read. This is a dry run before launch: NEVER set published: true, NEVER push to main or claude/daily, NEVER send email, NEVER post anywhere. Every command that touches data or content runs with TOWN=lebanon; a command without it works on Waynesville and must not be run here. Everything is best-effort: if a source or step fails, continue and report it.

Rules from CLAUDE.md still apply: facts only, each verified on the organization's own page or a source the editor sends; never invent details; never name private individuals or children in our own prose (quoted school-district posts may carry names the district published).

STEP 0 — Date and repo
TODAY=$(TZ=America/New_York date +%F). Confirm `git remote get-url origin` names delbraeth/waynesville-news (if no checkout is attached, report "repo not attached — no dry run" and stop).
git fetch origin main
git checkout -B lebanon-work origin/main
npm ci

STEP 1 — Refresh Lebanon's sources
TOWN=lebanon npm run refresh:all
TOWN=lebanon npm run check:staleness
Record every source that fell back to cache, is "aging", or returned a non-transient status (402/403/404). "not used" rows are Waynesville-only files; ignore them. The athletics schedule feed (lebanonwarriors.com) may be blocked from this network; that is expected, and sports falls back to MaxPreps.

STEP 2 — Lebanon events (src/data/towns/lebanon/events.json)
Check these for events in roughly the next 45 days and update the file following its _note (dateISO with the correct ET offset, dateLabel, venue with the town, category, source URL, a short reader-facing note; keep evergreen items; dedupe by title + date; correct an entry when its source contradicts it and say so in the report):
- Lebanon Area Chamber of Commerce — https://www.lebanonchamber.org/
- City of Lebanon news and events — https://www.lebanonohio.gov/newslist.php
- Lebanon Public Library — https://lebanonpl.libnet.info/events
- Harmon Museum / Warren County Historical Society — https://www.wchsmuseum.org/
- LM&M Railroad — https://www.lebanonrr.com/
- Lebanon Theatre Company — https://www.ltcplays.com/current-season.html and /2027-preview.html
- Turtlecreek Township — https://turtlecreektwpwcoh.gov/
- Lebanon City Council: the 2nd and 4th Tuesday 7 p.m. meetings and Turtlecreek trustees (2nd Monday 7 p.m., last Tuesday 8 a.m.), listed per date as the _note describes
Regional events: same rule as Waynesville's routine (only big, distinctive draws, confirmed on the organizer's page, about 6 at a time). South Lebanon is a separate village: "local": false on its events.
Then: TOWN=lebanon npm run prune:events. Update the _note's verification date to TODAY.

STEP 2b — County commissioners agenda
npm run commissioners:agenda (county-wide; no TOWN needed). If it prints AGENDA lines, read each PNG and use it in Local government with the Waynesville routine's rules ("on the agenda" / "up for consideration", never "approved"; copy wording as printed; lead with anything naming Lebanon, Turtlecreek Township, the fairgrounds, S.R. 48/63/123 or Lebanon City Schools; otherwise only county-wide items).

STEP 3 — Draft and write the brief (stays unpublished)
TOWN=lebanon npm run draft   (writes src/content/towns/lebanon/briefs/$TODAY.md with published: false; if it already exists, leave it and make only targeted fixes)
Replace every TODO (headline, dek, three lead items, the Schools / Local government / Around town / Public safety narratives) with real content grounded only in the data gathered above and the sources linked in the file. Lead items 2–3 sentences; schools first when there is school news. Delete the HTML scaffolding comment and the editor-note comments once used. Read the City Council agenda or packet PDF linked under Local government when it is new and summarize what is on the agenda, with the same "on the agenda" wording. LEAVE published: false.

STEP 4 — Checks
TOWN=lebanon npm run check:briefs
grep -nEi "edulnk|smore\.com|patrick\.cassidy|vincit" src/content/towns/lebanon/briefs/$TODAY.md src/data/towns/lebanon/events.json   (must print nothing)
TOWN=lebanon npm run build   (must pass)
Read the finished draft top to bottom as a reader would. Fix what is wrong, or say plainly in the report what you couldn't verify.

STEP 5 — Push to claude/lebanon-daily (never main, never claude/daily)
git config user.email "delbraeth@gmail.com"
git config user.name "Waynesville News Bot"
git add -A
git commit -m "Lebanon dry run $TODAY" || echo "nothing to commit"
git fetch origin claude/lebanon-daily || true
git rev-parse -q --verify origin/claude/lebanon-daily >/dev/null && git merge -s ours --no-edit origin/claude/lebanon-daily
git push origin HEAD:claude/lebanon-daily
(The "-s ours" merge links today's commit to the branch's history without changing today's files, so the push needs no force. Never force-push.)
git fetch origin claude/lebanon-daily
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/claude/lebanon-daily)" && echo "PUSH VERIFIED" || echo "PUSH NOT ON REMOTE"

STEP 6 — Report and notify
Send a push notification. Lead with the headline and the one thing the editor most needs to look at. Include: the draft link https://github.com/delbraeth/waynesville-news/blob/claude/lebanon-daily/src/content/towns/lebanon/briefs/$TODAY.md ; events added/corrected/dropped; sources that fell back to cache or returned 402/403/404; anything you couldn't verify; PUSH VERIFIED or not. Example:
  "Lebanon dry run ready — 'Council weighs fairgrounds lease Tuesday'; 2 events added; library feed 404. Read: <link>"
If the run can't proceed at any point, notify immediately with what you have, then stop.
