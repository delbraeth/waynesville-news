# Lebanon, Ohio: source list for a daily brief (lebanonoh.news)

Checked Nov. 29, 2026. "Can a script read it?" means whether the daily run
could pull it automatically the way Waynesville's sources are pulled.
**Reuse** names the Waynesville script that already does the same job.

Legend: ✅ easy (plain page, PDF list, feed) · 🟡 doable with work (JavaScript
calendar, odd format, needs a bridge) · ❌ blocked or not found (needs the
editor, a different source, or permission).

## Already covered: county-wide sources (no new work)

| Source | Notes | Reuse |
|---|---|---|
| Warren County Commissioners (agendas, minutes, resolutions) | Lebanon is the county seat; same feed | `fetch-commissioners`, `commissioners:agenda` |
| County Engineer road closures, ODOT/OHGO work zones | Re-center the 8-mile radius on Lebanon | `fetch-roads` |
| Prosecutor press releases | Same feed | `fetch-prosecutor-press` |
| County building permits | Filter to Lebanon / Turtlecreek / Union | `fetch-permits` |
| Elections (Board of Elections) | Swap in Lebanon's issues and races | `fetch-elections` |
| North Warren County Transportation Plan | Lebanon is in the study area (Turtlecreek held a residents' meeting on it Nov. 24) | `fetch-nwctp` |
| NWS weather | Lebanon coordinates | `fetch-weather` |
| News headlines, obituaries (Google News) | Change the search terms to Lebanon | `fetch-headlines`, `fetch-obituaries` |
| Warren County tourism calendar | Same site | (events step) |

## City of Lebanon: lebanonohio.gov (Revize; no blocking, no feeds)

| What | Where | Freshness | Can a script read it? | Reuse |
|---|---|---|---|---|
| City Council agendas, packets, minutes | `/government/agendas___minutes/city_council_meeting_agendas___minutes/2026.php` | 11/24 agenda posted; minutes through 11/10 | ✅ HTML table of PDF links. Read the link text, not file names (some are misdated) | like `fetch-village-minutes` (new parser) |
| Council schedule | 2nd and 4th Tuesday, 7 p.m.; work sessions 1st Tuesday and 3rd Monday | — | ✅ fixed rule | like `nextTownshipMeeting` |
| Council video | YouTube playlist; also Channel 6 | — | ✅ YouTube has feeds | new |
| Planning Commission, Zoning Appeals, other boards | `/government/agendas___minutes/` (per-board 2026 pages) | not checked | ✅ same table format | same parser |
| City news and notices | `/newslist.php` | newest Oct. 30; about 1–3 a month | ✅ HTML list | like `fetch-notices` (new parser) |
| Police media releases | `/departments/police/media_releases.php` | **stale** (newest Dec. 2025) | ✅ but little there; police news is mostly on Facebook | — |
| City Facebook, Instagram, Nextdoor | linked from the police page | daily | 🟡 needs the same Facebook bridge as Wayne Local | `fetch-fb-schools` (add feeds) |
| City events calendar | `/calendar.php` | — | 🟡 loaded by JavaScript; needs the underlying request | new |
| Electric, water, utility notices; current projects; LebanonLife newsletter | department pages | not checked | likely ✅ | new |
| Municipal Court | court.lebanonohio.gov | holiday closings, notices only | ✅ but low news value | skip |

## Schools: Lebanon City Schools

| What | Where | Freshness | Can a script read it? | Reuse |
|---|---|---|---|---|
| District news | lebanonschools.org/district-news/ | newest Nov. 20; several a month | ✅ HTML list | new parser |
| District calendar | Google Calendar (`lebanonschools.org_6tcfucbnn3ckmerekd2nringss@group.calendar.google.com`), plus building calendars | current | ✅ Google Calendar, same as Wayne Local | `fetch-school-calendar` (new ID) |
| Board of education agendas and minutes | board page | **stale** (newest 2021); meetings only show up in news posts | ❌ ask the district where current agendas live | `fetch-board-recap` won't work as is |
| Delays and closings | text alerts, website, Facebook only | — | 🟡 Facebook bridge; website posting spot not found | `fetch-closings` (rework) |
| District Facebook | facebook.com/LebanonCitySchools | daily | 🟡 bridge | `fetch-fb-schools` |
| Athletics schedules (Warriors) | lebanonathletics.org (PlayOn) | current | ✅ HTML lists. Its venue field wrongly says "Lebanon, TN" | new parser |
| Scores and schedules | MaxPreps, Lebanon Warriors (OH) | current | ✅ same as the Spartans | `fetch-sports` (new team) |
| Athletics Facebook, X | linked from the athletics site | — | 🟡 bridge | — |

## Library and museum

| What | Where | Freshness | Can a script read it? | Reuse |
|---|---|---|---|---|
| Lebanon Public Library events (101 S. Broadway) | `lebanonpl.libnet.info` (Communico) | current | 🟡 new calendar system (not WhoFi like Mary L. Cook); main library site blocked our reader (403) | new parser |
| Harmon Museum / Warren County Historical Society (105 S. Broadway) | wchsmuseum.org; events page; possible feed at `/1/feed` | December events posted | 🟡 events list loads by JavaScript; try the feed | like `fetch-museum` (new) |

## Townships

| What | Where | Freshness | Can a script read it? | Reuse |
|---|---|---|---|---|
| Turtlecreek Township trustees (meeting calendar) | turtlecreektwpwcoh.gov (new site; old address redirects) | meetings listed into Feb. 2027 | ✅ has a calendar feed (`webcal://turtlecreektwpwcoh.gov/feed/my-calendar-google/`) | new (simpler than Wayne Twp.) |
| Turtlecreek minutes | `/meeting-minutes/` (PDFs) | newest Oct. 12 | ✅ | like `fetch-township-agendas` |
| Turtlecreek announcements, legal notices | `/announcements/` | Nov. 24 items | ✅ | like `fetch-notices` |
| Turtlecreek township and fire Facebook | linked on the site | daily | 🟡 bridge | — |
| Union Township (Warren County) | **not found** | — | ❌ find the official site | — |

## Community, events, business

| What | Where | Freshness | Can a script read it? | Reuse |
|---|---|---|---|---|
| Lebanon Area Chamber: community calendar, member directory, news | business.lebanonchamber.org | — | ❌ blocks automated readers (403) | `fetch-directory` won't work; directory built by hand |
| Chamber event pages (Carriage Parade, Third Fridays, Country Music Festival, Chocolate Walk) | lebanonchamber.org | Carriage Parade Dec. 5, 2026 posted | ✅ plain pages, checked by hand like Waynesville's | (events step) |
| Warren County Post, Lebanon section | warrencountypost.com/g/lebanon-oh/ | 1–3 Lebanon items a week; newest Nov. 27 | ✅ HTML list (mixed towns; filter to Lebanon) | `fetch-headlines` (add) |
| LM&M Railroad | lebanonrr.com | North Pole Express from Nov. 20 | 🟡 dates only in the booking widget | (events step, by hand) |
| City "Lebanon Charm" visitor pages and events | lebanonohio.gov/visitors/ | not checked | likely ✅ | — |
| Warren County Fairgrounds (in Lebanon) | **not found** | — | ❌ find the site | — |

## What this means

- **Reused as is:** all the county-wide sources and about a third of the
  Waynesville scripts (weather, roads, commissioners, prosecutor, permits,
  elections, transportation plan, school Google Calendar, MaxPreps, headlines,
  obituaries).
- **New parsers, 7–9 of them, each small:** city council and boards, city
  news, school news, athletics site, library (Communico), museum, Turtlecreek
  calendar, minutes and notices. The formats are plain and none is blocked.
- **Facebook bridge feeds** for the school district, city, athletics,
  Turtlecreek and its fire department. Several Lebanon channels post mainly
  on Facebook, as Wayne Local does.
- **Needs a person:**
  - **Chamber:** its calendar and directory block automated readers, so the
    business directory would be built by hand, or ask the chamber for an
    export.
  - **School board:** current agendas aren't posted, so ask the district
    where to find them.
  - **To find:** the Union Township and Warren County Fairgrounds sites.
  - **Library:** its main site blocked our reader, though its events
    calendar works.
- **Thin spots compared with Waynesville:** police news is mostly on social
  media (the city's releases page is a year old). City news posts are only
  monthly. Most of the daily news will come from the council and boards,
  schools, the Warren County Post and county sources.
- **Watch for:** Lebanon, PA/OR/TN and the separate village of South Lebanon
  show up in every search. Filter by "Warren County" or "45036".

## Decision (editor, 2026-11-29): one codebase, many towns

Lebanon will be built on the same codebase as Waynesville, not a copy, so
more Warren County towns (Franklin next, possibly) can be added the same way.
Rough plan, nothing started yet:

1. **Per-town settings:** a town file with name, domain, masthead, map
   center, ZIP codes, school district, city and township sources, email list,
   podcast, YouTube and Facebook IDs. Everything now hard-coded as
   "Waynesville", "Wayne Local", "Corwin" or "Wayne Township" (about 86 of 125
   code files) reads from it instead.
2. **Shared county layer:** commissioners, roads, prosecutor, permits,
   elections, the transportation plan and tourism are fetched once and used
   by every town.
3. **Town source plugins:** each town lists which fetchers it uses (council
   minutes, school news, library calendar, township and so on), so a new
   town is mostly settings plus any new parser its sites need.
4. **Per-town data and builds:** each town's events, directory, organizations
   and stories in its own folder; one build per town, each deployed to its
   own domain (waynesville.news, lebanonoh.news, …).
5. **Per-town daily routine and workflows:** the same daily pipeline (brief,
   email, audio, video, feeds) run once per town, with its own schedule.
6. **Waynesville first, unchanged:** do the conversion with Waynesville as
   the only town and check that its output is identical. Then add Lebanon.
