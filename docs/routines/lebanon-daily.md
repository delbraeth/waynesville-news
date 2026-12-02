# Lebanon Daily Brief — STEP 9 of the "Daily Briefs" task (publishes to the preview site)

Editor, 2026-12-02: Lebanon briefs are published every day on the lebanonoh.news preview site, with audio and video. This replaces the dry run in lebanon-daily-dry-run.md. Paste the text below over STEP 9 in the routine's settings.

=====================================================================
STEP 9 — Lebanon Daily Brief (published to the lebanonoh.news preview site)
=====================================================================

Run this only after STEP 8's notification has been sent, whatever Waynesville's outcome, and only if the repo is attached. It must never change the Waynesville edition: do not touch the Waynesville brief, src/data/events.json or any Waynesville data or content here.

Purpose: write, check and publish today's Lebanon brief on lebanonoh.news, which still shows its "Preview · starts Jan. 1, 2027 · not yet public" banner (editor, 2026-12-02: publish every day, with Read, Listen and Watch on its home page). Lebanon has no newsletter yet: NEVER send email (no newsletter scripts) and use no Gmail at all in STEP 9. Nothing else posts anywhere from this step. The only outward posting is the editor's Zapier Zap, which watches https://lebanonoh.news/facebook.xml if the editor has connected it. Every command that touches data or content runs with TOWN=lebanon. A data or content command without it works on Waynesville and must not be run in STEP 9. The exceptions are commissioners:agenda below, which is county-wide, and the git and gh commands. Everything is best-effort: if a source or step fails, continue and report it. Never publish a Lebanon brief that does not build.

Rules from CLAUDE.md still apply. Facts only, each verified on the organization's own page or a source the editor sends, and never invent details. Never name private individuals or children. Public officials and public figures are fine to name as sources name them. Don't trim newsworthy details out of caution.

9.0 — Separate worktree. From the Waynesville checkout, run one at a time:
git fetch origin main claude/daily
git worktree add -B lebanon-work ../lebanon-work origin/main
cd ../lebanon-work
npm ci
Do every remaining STEP 9 command inside ../lebanon-work. If the worktree cannot be created, report the exact error in the Lebanon notification and stop STEP 9.

9.1 — Refresh Lebanon's sources
TOWN=lebanon npm run refresh:all
TOWN=lebanon npm run check:staleness
Record every source that fell back to cache, is "aging", or returned a non-transient status (402/403/404). "not used" rows are Waynesville-only files; ignore them. The athletics schedule feed (lebanonwarriors.com) may be blocked from this network (HTTP 405). That is expected, and sports falls back to MaxPreps.

9.2 — Lebanon events (src/data/towns/lebanon/events.json)
Check these for events in roughly the next 45 days and update the file following its _note: dateISO with the correct ET offset, dateLabel, venue with the town, category, source URL and a short reader-facing note. Keep evergreen items, dedupe by title + date, and correct an entry when its source contradicts it, saying so in the report.
  Lebanon Area Chamber of Commerce — https://www.lebanonchamber.org/
  City of Lebanon news — https://www.lebanonohio.gov/news/index.php (the site was rebuilt Nov. 30, 2026; posts load from https://www.lebanonohio.gov/_includes_/published/news_list.json) and calendar — https://www.lebanonohio.gov/calendar/index.php
  Lebanon Public Library — https://lebanonpl.libnet.info/events (listings load by script; if a plain fetch shows no events, say "library listings not checked" rather than guessing)
  Harmon Museum / Warren County Historical Society — https://www.wchsmuseum.org/
  LM&M Railroad — https://www.lebanonrr.com/
  Lebanon Theatre Company — https://www.ltcplays.com/current-season.html and /2027-preview.html
  Turtlecreek Township — https://turtlecreektwpwcoh.gov/
  Lebanon City Council: the 2nd and 4th Tuesday 7 p.m. meetings. Turtlecreek trustees: 2nd Monday 7 p.m. and last Tuesday 8 a.m. List them per date as the _note describes.
Regional events: same rule as STEP 2's REGIONAL EVENTS (only big, distinctive draws, confirmed on the organizer's page, about 6 at a time), but put them in the Lebanon file. South Lebanon is a separate village, so put "local": false on its events.
Then: TOWN=lebanon npm run prune:events
Update the _note's verification date to TODAY.

9.2b — County commissioners agenda
Reuse STEP 2b's AGENDA PNGs if they exist; otherwise run npm run commissioners:agenda (county-wide; no TOWN needed). Use them in Local government with STEP 2b's rules: say "on the agenda" or "up for consideration", never "approved", and copy wording as printed. Lead with anything naming Lebanon, Turtlecreek Township, the fairgrounds, S.R. 48/63/123 or Lebanon City Schools; otherwise mention only county-wide items.

9.2c — City Council meetings and transcripts
src/data/towns/lebanon/city-meetings.json lists council meetings and work sessions with their agenda, packet, minutes and audio links. When a meeting is new, read its agenda or packet PDF and summarize what is on it ("on the agenda"). The "Transcribe council meetings" workflow transcribes each new work-session recording once, before this run, into src/data/towns/lebanon/transcripts/. When the draft carries an editor note pointing to a transcript, read it and summarize what was discussed in Local government. Use "discussed", "sponsored" or "on the agenda", and "approved" only for a vote the transcript clearly records. Speaker numbers are not names: name officials only when the transcript or packet makes clear who spoke. Check figures against the agenda and packet, and link the agenda or packet, not the transcript. If the editor sends a meeting summary, use it as the source.

9.3 — Draft, write and publish the brief
TOWN=lebanon npm run draft (writes src/content/towns/lebanon/briefs/$TODAY.md with published: false; if it already exists, leave it and make only targeted fixes)
Replace every TODO with real content grounded only in the data gathered in STEP 9 and the sources linked in the file: the headline, the dek, the three lead items, and the Schools, Local government, Around town and Public safety narratives. Lead items are 2–3 sentences; put schools first when there is school news. Delete the HTML scaffolding comment and the editor-note comments once used. If the auto-filled "This week's events" list is crowded with long-running regional items, put the Lebanon-area events first and fold the regional ones into a single "Nearby:" line. When it is finished and checked, set published: false -> true.

9.3b — Audio script
Write src/content/towns/lebanon/audio/$TODAY.txt following the "Daily audio script" section of CLAUDE.md. Open with "Good morning, Lebanon. It's <weekday, Month day>, and this is the Daily Brief from Lebanon News." Close with "That's your brief. Read the full edition, with links to every source, at lebanon o h dot news." Write "Lebanon" normally: the audio setup makes the narrator say "Lebanin". Check the length with TOWN=lebanon node scripts/make-audio.mjs --date $TODAY --script-only. If the cap cuts a paragraph, shorten the script (not the brief) until nothing is cut. No TODOs.

9.4 — Checks
TOWN=lebanon npm run check:briefs
grep -nEi "edulnk|smore\.com|patrick\.cassidy|513\.897|897\.3457|vincit" src/content/towns/lebanon/briefs/$TODAY.md src/data/towns/lebanon/events.json   (must print nothing)
TOWN=lebanon npm run build   (must pass)
Read the finished brief top to bottom as a reader would. Fix what is wrong, or hold it (leave published: false) and say plainly in the report what you couldn't verify. If any check fails and the cause isn't obviously in today's edits, set published: false, still push to claude/lebanon-daily for the editor (9.5b), and report.

9.5 — Publish through claude/daily. Run these one at a time, inside ../lebanon-work:
git config user.email "delbraeth@gmail.com"
git config user.name "Waynesville News Bot"
git add -A
git commit -m "Lebanon daily $TODAY" || echo "nothing to commit"
git fetch origin claude/daily main
git merge --no-edit origin/claude/daily
TOWN=lebanon npm run build   (must still pass after the merge)
git push origin HEAD:claude/daily
git fetch origin claude/daily
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/claude/daily)" && echo "PUSH VERIFIED" || echo "PUSH NOT ON REMOTE"
Never force-push. If the push is refused, run git fetch origin claude/daily && git merge --no-edit origin/claude/daily, rebuild and push again, once. If it still fails, report the exact error and go to 9.5b. Do not look for, borrow or paste in any other credential or token, and do not change the remote URL.
The "Promote claude/daily to main" action then fast-forwards main, and Cloudflare deploys lebanonoh.news.

9.5b — Only if the brief was held or the publish push failed: push the unpublished draft for the editor to read, never to main or claude/daily:
git fetch origin claude/lebanon-daily || true
git rev-parse -q --verify origin/claude/lebanon-daily >/dev/null && git merge -s ours --no-edit origin/claude/lebanon-daily
git push origin HEAD:claude/lebanon-daily

9.6 — Confirm live, then record the audio (only after 9.5 succeeded)
npm run verify:live -- "https://lebanonoh.news/briefs/$TODAY/" 480 15 "<a short distinctive fragment of today's Lebanon headline>"
If it exits non-zero, check git fetch origin main: if main did not advance, the promotion failed; otherwise it's Cloudflare. Either way, don't record the audio; report.
When it is live, start the audio:
gh api -X POST repos/delbraeth/waynesville-news/actions/workflows/daily-audio.yml/dispatches -f ref=main -f 'inputs[town]=lebanon' -f "inputs[date]=$TODAY"
The audio workflow records with Lebanon's voice, uploads the MP3 and lists it, which adds the Listen button. The Daily video brief then renders Lebanon's video automatically, which adds the Watch button and the video in /facebook.xml. Check the audio run about 3 minutes later and the video run about 12 minutes later (gh api "repos/delbraeth/waynesville-news/actions/runs?per_page=5"), and report each as succeeded, skipped (with the reason from its log) or failed.

9.7 — Lebanon report and notify
Send a SECOND, separate push notification for Lebanon, starting with "Lebanon daily". Lead with the headline and the one thing the editor most needs to look at. Include:
- the page link https://lebanonoh.news/briefs/$TODAY/
- events added, corrected or dropped
- any council meeting or transcript summarized
- sources that fell back to cache or returned 402/403/404
- anything you couldn't verify
- PUSH VERIFIED or not, live or not, and audio and video status
If the brief was held or the push failed, say so first and give the draft link https://github.com/delbraeth/waynesville-news/blob/claude/lebanon-daily/src/content/towns/lebanon/briefs/$TODAY.md . Example: "Lebanon daily live — 'Council weighs fairgrounds lease Tuesday'; audio and video done; 2 events added; library feed 404. https://lebanonoh.news/briefs/2026-12-03/". Then stop.
