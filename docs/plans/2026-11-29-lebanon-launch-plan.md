# Lebanon launch plan: lebanonoh.news, Jan. 1, 2027

Written Nov. 29, 2026; updated Nov. 30 with the editor's decisions (see
"Decisions made Nov. 30" below). Builds on the source list
(`2026-11-29-lebanon-source-list.md`) and the editor's decision to run every
town from one codebase. Five weeks, with Christmas in week 4.

## Decisions made Nov. 30 (editor)
- **Masthead:** "Lebanon News".
- **Audio and video go live at launch,** Jan. 1, not a week later.
- **Waynesville announces Lebanon at go-live,** in the Brief and on Facebook.
- **Three new rss.app feeds for Lebanon:** the library, the chamber and the
  fire division. Police and the Harmon Museum are added later, as needed.
- **Newsletter:** instead of the +$29/month add-on, Lebanon gets its own
  free Buttondown account, which the editor sets up. Buttondown's free plan
  covers the first 100 subscribers and includes the API that the send
  workflow uses. Waynesville already runs on a free account (23 subscribers
  as of Nov. 30), so the add-on wasn't worth it.
- **The Lebanon dry run runs as STEP 9 of the "Daily Briefs" task,** not as
  a routine at its own time.
- **Still to build for Lebanon:** the audio, video and newsletter workflows.

## Launch scope

**Day one (Jan. 1):**
- The website: brief, events, directory, schools, government, sports pages.
- The daily brief, written by the morning routine and checked like
  Waynesville's.
- Email to subscribers.
- Facebook posts (Zapier).
- Audio episode and video (decided Nov. 30: at launch, not a week later).
  They have to pass their checks in the dry runs.

**Right after launch (January):**
- Apple Podcasts listing (Apple needs live episodes to review).
- YouTube uploads.
- Holiday Lights–style seasonal guides.
- What We Do Wednesday.
- Menus.
- Supporters.

**Rule for the whole project: Waynesville never breaks.** Every change ships
with Waynesville's output checked identical. No large Waynesville changes
Dec. 21–Jan. 5.

## Timeline

### Week 1: Nov. 30–Dec. 6. One codebase, Waynesville only
- **Build:**
  - Add a town settings file (name, domain, masthead, map center, ZIPs,
    school district, sources, accounts).
  - Move everything hard-coded to Waynesville into it, in small PRs.
  - After each PR, build Waynesville and compare: pages, feeds, email and
    audio script must match.
- **Editor:**
  - Register lebanonoh.news. (Masthead decided Nov. 30: "Lebanon News".)
  - Set up the accounts: Facebook page, YouTube channel, a free Buttondown
    account for Lebanon (add its API key as a repository secret), the
    Lebanon news inbox, and a Cloudflare site for the domain.
  - Email the district: where are current board agendas posted?
  - Email the chamber: can we have a member-directory export?
- **Milestone (Dec. 6):** Waynesville runs from the settings file, output
  unchanged.

### Week 2: Dec. 7–13. Shared county layer and a Lebanon skeleton
- **Build:**
  - County sources (commissioners, roads, prosecutor, permits, elections,
    transportation plan, tourism) fetched once, shared by both towns.
  - Per-town data folders.
  - One build per town, each deployed to its own domain.
  - The Lebanon site goes up at lebanonoh.news, hidden from search and
    marked "coming Jan. 1".
- **Data, Claude:** Lebanon's starting events, organizations, churches,
  resources, trails, places for the video maps, and the Visit page.
- **Data, editor:** business directory by hand, or from the chamber export.
- **Milestone (Dec. 13):** the Lebanon skeleton site is live (private), with
  county news and events.

### Week 3: Dec. 14–20. Lebanon sources and the daily pipeline
- **Build:** new Lebanon parsers:
  - City council and boards.
  - City news.
  - Lebanon City Schools news and Google Calendar.
  - Warriors athletics, plus MaxPreps.
  - Library (Communico).
  - Harmon Museum.
  - Turtlecreek Township: calendar feed, minutes, notices.
  - Warren County Post Lebanon stories.
  - Facebook bridge feeds for the district, city, athletics and Turtlecreek.
  - rss.app feeds (decided Nov. 30): library, chamber and fire division.
    Police and the Harmon Museum come later, as needed.
- **Daily pipeline per town:** draft, checks, build, publish branch, email.
  Lebanon's dry run runs as STEP 9 of the "Daily Briefs" task, after
  Waynesville's edition is done (decided Nov. 30), not at its own time.
- **Milestone (Dec. 20):** a full Lebanon brief drafts automatically, not
  yet published.

### Week 4: Dec. 21–27. Audio, video, feeds and dry runs (Christmas week)
- **Build:**
  - Lebanon audio: voice, opener lines, house spots.
  - Video: places map, home pin, photos.
  - GitHub Actions workflows for Lebanon: daily audio, daily video and the
    newsletter send. None exist yet (as of Nov. 30); today's are
    Waynesville-only.
  - Podcast feed, Facebook feed, video feed.
  - Storage folders by town.
- **Dry runs:** the routine drafts a real Lebanon brief every morning. The
  editor reads each one and Claude fixes what's wrong, with nothing public.
- **Editor:** a test email to yourself, then a soft-launch list of a few
  trusted readers.
- **Milestone (Dec. 27):** four clean dry runs in a row: brief, email, audio
  and video.

### Week 5: Dec. 28–Jan. 1. Soft launch, then launch
- **Dec. 28–31, soft launch:**
  - Briefs publish to the site, still hidden from search.
  - Email goes to the soft-launch list.
  - Holiday week is quiet, which makes it a good shakedown.
- **Jan. 1, launch:**
  - Search indexing on.
  - Announcement in the Waynesville Brief and on both Facebook pages.
  - Email sign-up open.
  - Facebook Zap on.
- **Jan. 2–9:**
  - Submit the podcast to Apple. Set up the YouTube Zap. Note (Nov. 30):
    YouTube's podcast-feed import posts audio over a still image, even when
    the feed carries the MP4, so real video on YouTube needs a direct
    upload (the Zap on /video.xml, or an upload step in the workflow).
  - Add What We Do Wednesday and the seasonal features.

## Decisions needed from the editor (by Dec. 2)
1. ~~**Masthead name.**~~ Decided Nov. 30: "Lebanon News".
2. ~~**Launch scope:** confirm that audio and video can slip a week if they
   aren't ready.~~ Decided Nov. 30: audio and video go live at launch.
3. ~~**Lebanon's daily run time.**~~ Decided Nov. 30: the dry run is STEP 9
   of the "Daily Briefs" task, so there's no separate run time.
4. ~~**Cross-promotion.**~~ Decided Nov. 30: Waynesville announces Lebanon
   at go-live.
5. ~~**Newsletter.**~~ Decided Nov. 30: a separate free Buttondown account
   for Lebanon ($0). The Lebanon send workflow reads that account's own API
   key from its own repository secret, so the two towns' lists never mix.
6. **Budget:**
   - Domain.
   - Buttondown: $0 (a free account for Lebanon, up to 100 subscribers).
   - rss.app: three new feeds (library, chamber, fire division); police and
     the Harmon Museum later.
   - ElevenLabs: two towns use about a third of the current plan, so no
     change needed.

## Risks and how we handle them
| Risk | Plan |
|---|---|
| Audio or video not ready for Jan. 1 (now a launch item) | Have the Lebanon audio, video and newsletter workflows built before the week-4 dry runs start, so every dry run tests them; as in Waynesville, a day that fails its check holds that day's audio or video, not the brief or the email |
| Holidays eat a week | Week 4 is dry runs only; nothing new built after Dec. 20 except fixes |
| The conversion breaks Waynesville | Small PRs, each one checked for identical output; no merges the evening before a run |
| Chamber blocks automated reading | Directory built by hand; chamber events checked by hand like Waynesville's |
| No current school board agendas online | Use district news and Facebook posts until the district answers |
| Facebook bridge limits or cost | Start with the district and city; add athletics and Turtlecreek as the plan allows |
| Lebanon's thin daily news (city posts monthly; police mostly on social media) | Lean on council and boards, schools, the Warren County Post, county sources and events; quality over filler |
| Jan. 1 is a holiday and a quiet news day | Launch with a strong "what to expect in 2027" brief; the first full news day is Jan. 2 |
| Name mix-ups (Lebanon PA, OR, TN; South Lebanon) | Every Lebanon fetcher and search filters to Warren County or ZIP 45036 |
