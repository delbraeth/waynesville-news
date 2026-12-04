// Assemble an UNPUBLISHED draft brief straight into the content collection.
//
// Writes src/content/briefs/<date>.md with `published: false` (hidden from the
// site). It auto-fills the factual scaffolding — weather, this-week's events,
// the next government meeting, candidate headlines — and leaves TODO slots for
// the reported items, each with source links. To publish, the editor fills it
// in and flips `published: true` (easiest on github.com — no terminal).
// Nothing here invents news.
import { writeFile, readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { nextCommissionersMeeting } from "../src/lib/nextMeeting.js";
import { nextTownshipMeeting, nextCityMeeting } from "../src/lib/nextTownshipMeeting.js";
import { dropPastEventPosts } from "./lib/fb-past-events.mjs";
import { isFridayET, buildWeekendPlanner } from "./lib/weekend-planner.mjs";
import { isWednesdayET, pickFeature, featureSection } from "./lib/what-we-do.mjs";
import { isScheduleChange, CLOSING_WINDOW_HOURS } from "./lib/closings.mjs";
import town, { dataFile, contentFile, CONTENT_REL } from "./lib/town.mjs";
const SCH = town.schools, ATH = town.schools.athletics, GOV = town.government;
// Town-specific wording and source lists (town.json → draft).
const D = town.draft ?? {};
const NWS_URL = `https://forecast.weather.gov/MapClick.php?lat=${town.center.lat}&lon=${town.center.lon}`;

const root = new URL("..", import.meta.url);
// "src/data/x.json" means the town's (or the county's) data file x.json.
const readJSON = async (p) => JSON.parse(await readFile(p.startsWith("src/data/") ? dataFile(p.slice("src/data/".length)) : new URL(p, root), "utf8"));

const now = new Date();
// Today's date in EASTERN time, not UTC — toISOString() would roll to
// tomorrow's date for any run after 8 PM ET, misdating the brief and then
// blocking the next morning's run via the exists-check below.
// (en-CA formats as YYYY-MM-DD.)
const iso = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
}).format(now);

// Never clobber a brief that already exists for today — draft or already
// published. If the daily workflow runs more than once in a day (retry,
// manual re-run, race with a same-day publish), this must be a no-op, not a
// silent overwrite of real content with a blank TODO scaffold.
const targetPath = contentFile(`briefs/${iso}.md`);
if (existsSync(targetPath)) {
  console.log(`${CONTENT_REL}/briefs/${iso}.md already exists — not overwriting. Skipping draft generation.`);
  process.exit(0);
}

const events = await readJSON("src/data/events.json");
let weather = null;
try { weather = await readJSON("src/data/weather.json"); } catch { /* optional */ }
let suggested = [];
try { suggested = (await readJSON("src/data/suggested-headlines.json")).items ?? []; } catch { /* optional */ }
let prosecutorItems = [];
try { prosecutorItems = (await readJSON("src/data/prosecutor-press.json")).items ?? []; } catch { /* optional */ }
let obituaries = [];
try { obituaries = (await readJSON("src/data/obituaries.json")).items ?? []; } catch { /* optional */ }
let sheriffPosts = [];
try { sheriffPosts = ((await readJSON("src/data/sheriff.json")).items ?? []).filter((p) => !/^RT by @/i.test(p.title ?? "")); } catch { /* optional */ }
// Imagine Lebanon citizens' group (Lebanon): background only, never listed.
let imaginePosts = [];
try { imaginePosts = (await readJSON("src/data/fb-imagine.json")).items ?? []; } catch { /* optional; Lebanon only */ }
let fbAthletics = [];
try { fbAthletics = dropPastEventPosts((await readJSON("src/data/fb-athletics.json")).items ?? []); } catch { /* optional */ }
let swimming = { results: [], upcoming: [] };
try { swimming = await readJSON("src/data/swimming.json"); } catch { /* optional */ }
let sports = { results: [], upcoming: [] };
try { sports = await readJSON("src/data/sports.json"); } catch { /* optional */ }
let libraryEvents = [];
let libraryCalendar = [];
try {
  const lib = await readJSON("src/data/library-events.json");
  libraryEvents = lib.items ?? [];
  libraryCalendar = lib.calendar ?? [];
} catch { /* optional */ }
let commissionersDocs = [];
try { commissionersDocs = (await readJSON("src/data/commissioners.json")).items ?? []; } catch { /* optional */ }
let townshipAgendas = [];
try { townshipAgendas = (await readJSON("src/data/township-agendas.json")).items ?? []; } catch { /* optional */ }
let shopsEvents = [];
try { shopsEvents = (await readJSON("src/data/shops-events.json")).items ?? []; } catch { /* optional */ }
let caesarCreekEvents = [];
try { caesarCreekEvents = (await readJSON("src/data/caesar-creek-events.json")).items ?? []; } catch { /* optional */ }
let villageMinutes = null;
try { villageMinutes = (await readJSON("src/data/village-minutes.json")).item ?? null; } catch { /* optional */ }
let recapFeed = null;
try { recapFeed = await readJSON("src/data/board-recap-feed.json"); } catch { /* optional */ }
let boardRecap = null;
try { boardRecap = (await readJSON("src/data/board-recap.json")).item ?? null; } catch { /* optional */ }
let notices = [];
try { notices = (await readJSON("src/data/notices.json")).items ?? []; } catch { /* optional */ }
let nwctp = null;
try { nwctp = await readJSON("src/data/nwctp.json"); } catch { /* optional */ }
let museumEvents = [];
try { museumEvents = (await readJSON("src/data/museum-events.json")).items ?? []; } catch { /* optional */ }
let permits = null;
try { permits = await readJSON("src/data/permits.json"); } catch { /* optional */ }
let roads = [];
try { roads = (await readJSON("src/data/roads.json")).items ?? []; } catch { /* optional */ }
let elections = null;
try { elections = await readJSON("src/data/elections.json"); } catch { /* optional */ }
let fbSchools = [];
try { fbSchools = dropPastEventPosts((await readJSON("src/data/fb-schools.json")).items ?? []); } catch { /* optional */ }
let fbCaesarCreek = [];
try { fbCaesarCreek = dropPastEventPosts((await readJSON("src/data/fb-caesar-creek.json")).items ?? []); } catch { /* optional */ }
let fbTownship = [];
try { fbTownship = dropPastEventPosts((await readJSON("src/data/fb-township.json")).items ?? []); } catch { /* optional */ }
let closings = [];
try { closings = (await readJSON("src/data/closings.json")).items ?? []; } catch { /* optional */ }
let fbWcpd = [];
try { fbWcpd = dropPastEventPosts((await readJSON("src/data/fb-wcpd.json")).items ?? []); } catch { /* optional */ }
let cityMeetings = [];
try { cityMeetings = (await readJSON("src/data/city-meetings.json")).items ?? []; } catch { /* optional; towns with a council agenda page */ }
// Machine transcripts of recorded council meetings (scripts/transcribe-meetings.mjs).
let meetingTranscripts = [];
try { meetingTranscripts = (await readJSON("src/data/transcripts.json")).items ?? []; } catch { /* optional */ }
let fbCity = [];
try { fbCity = dropPastEventPosts((await readJSON("src/data/fb-city.json")).items ?? []); } catch { /* optional; towns with a city feed */ }
let athleticsNews = [];
try { athleticsNews = dropPastEventPosts((await readJSON("src/data/athletics-news.json")).items ?? []); } catch { /* optional; towns with an athletics website feed */ }
let fbLibrary = [];
try { fbLibrary = dropPastEventPosts((await readJSON("src/data/fb-library.json")).items ?? []); } catch { /* optional; towns with a library feed */ }
let fbChamber = [];
try { fbChamber = dropPastEventPosts((await readJSON("src/data/fb-chamber.json")).items ?? []); } catch { /* optional; towns with a chamber feed */ }
let fbWcpdFriends = [];
try { fbWcpdFriends = dropPastEventPosts((await readJSON("src/data/fb-wcpd-friends.json")).items ?? []); } catch { /* optional */ }
// Editor tips: facts the editor supplied between runs (editor-tips.json),
// shown in the draft as editor notes while their from–until window is open.
let editorTips = [];
try { editorTips = ((await readJSON("src/data/editor-tips.json")).items ?? []).filter((t) => t.from && t.until && iso >= t.from && iso <= t.until); } catch { /* optional */ }

const longDate = now.toLocaleDateString("en-US", {
  weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York",
});
// `new Date("YYYY-MM-DD")` is UTC midnight — 8:00 PM ET the PREVIOUS evening —
// so a 9 PM event stayed "upcoming" for four hours after it ended. Anchor to
// Eastern midnight using the offset actually in effect on that date.
const etOffset = (() => {
  const s = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "longOffset" })
    .formatToParts(now).find((p) => p.type === "timeZoneName")?.value ?? "GMT-05:00";
  return s.replace("GMT", "") || "-05:00";
})();
const todayStart = new Date(`${iso}T00:00:00${etOffset}`);

// Caesar Creek State Park runs naturalist programs most weeks, and the cache
// holds 60 days of them. Showing all of that daily would bury everything else,
// so the brief works from a two-week window.
const CAESAR_WINDOW_DAYS = 14;
// How many park programs may also appear in "This week's events". They already
// get their own section; a couple of entries in the shared list is a pointer,
// more would let one source crowd out the village calendar.
const CAESAR_IN_EVENTS_LIST = 2;

const caesarHorizon = new Date(todayStart.getTime() + CAESAR_WINDOW_DAYS * 86_400_000);
const caesarSoon = caesarCreekEvents
  .filter((e) => e.dateISO)
  .map((e) => ({ ...e, _d: new Date(e.dateISO) }))
  .filter((e) => e._d >= todayStart && e._d <= caesarHorizon)
  .sort((a, b) => a._d - b._d);

const soon = [
  ...events.items
    .filter((e) => !e.evergreen && e.dateISO)
    // Multi-day events stay listed until their last day (_end).
    .map((e) => ({ ...e, _d: new Date(e.dateISO), _end: new Date(e.endISO ?? e.dateISO) })),
  ...caesarSoon.slice(0, CAESAR_IN_EVENTS_LIST).map((e) => ({
    ...e,
    venue: "Caesar Creek State Park",
    source: e.link,
  })),
]
  .filter((e) => (e._end ?? e._d) >= todayStart)
  .sort((a, b) => a._d - b._d)
  .slice(0, 5);

const meeting = nextCommissionersMeeting(now);
const townshipMeeting = nextTownshipMeeting(now);
const cityMeeting = nextCityMeeting(now);
// City council (Lebanon): the latest posted agenda/packet and the latest
// minutes, from city-meetings.json. Links are already encoded, so no link().
const cityDocLine = (() => {
  if (!cityMeetings.length) return null;
  const day = (m) => m.dateLabel.replace(/, \d{4}$/, "");
  // Work sessions are listed too (since the city's Nov. 30, 2026 site rebuild); label them.
  const ws = (m) => (/work session/i.test(m.kind ?? "") ? "work session " : "");
  const latest = cityMeetings[0];
  const parts = latest.docs.filter((d) => !/minutes|audio/i.test(d.label)).map((d) => `[${ws(latest)}${d.label.toLowerCase()}, ${day(latest)}](${d.link})`);
  // The latest regular meeting's agenda too, when a work session is newer.
  const regular = ws(latest) ? cityMeetings.find((m) => !ws(m)) : null;
  if (regular) parts.push(...regular.docs.filter((d) => /agenda/i.test(d.label)).map((d) => `[${d.label.toLowerCase()}, ${day(regular)}](${d.link})`));
  const withMinutes = cityMeetings.find((m) => m.docs.some((d) => /minutes/i.test(d.label)));
  if (withMinutes) parts.push(...withMinutes.docs.filter((d) => /minutes/i.test(d.label)).map((d) => `[${ws(withMinutes)}minutes, ${day(withMinutes)}](${d.link})`));
  return parts.length ? `Latest posted by ${GOV.city.council}: ${parts.join(" · ")}.` : null;
})();
// A transcript of a council meeting from the past 10 days: point the writer to it.
const transcriptNote = (() => {
  const since = new Date(now.getTime() - 10 * 86_400_000).toISOString().slice(0, 10);
  const recent = meetingTranscripts.filter((t) => t.dateISO >= since);
  if (!recent.length) return "";
  return `<!-- Editor note (stripped before publication): machine transcript${recent.length > 1 ? "s" : ""} of ${recent.map((t) => `the ${t.kind.toLowerCase()} of ${t.dateLabel} (${t.minutes ?? "?"} min): ${t.file}`).join("; ")}. If the meeting hasn't been covered yet, read it and summarize what was discussed in Local government, leading with what matters most to readers: say "discussed", "sponsored" or "on the agenda", and "approved" only for a vote the transcript clearly records. Speaker numbers aren't names; name officials only when the transcript or the packet makes clear who spoke. Check figures against the agenda and packet. Link the meeting's agenda or packet, not the transcript. Delete this note when done. -->\n`;
})();
const cityMeetingLine = (cityMeeting
  ? `Also next up: **${cityMeeting.body}**, ${cityMeeting.whenLabel}, ${cityMeeting.location} — [agendas](${GOV.city.meetingsUrl}).${cityDocLine ? `\n${cityDocLine}` : ""}\n`
  : (cityDocLine ? `${cityDocLine}\n` : "")) + transcriptNote;
const latestAgenda = townshipAgendas[0];

// Commissioners: link the next meeting's agenda directly once the county has
// posted it, and list the latest posted agenda, resolutions and minutes.
// commissioners.json links are already percent-encoded, so they bypass link().
const meetingDay = meeting.when.slice(0, 10);
const docLink = (text, d) => `[${text}${d.label ? ` (${d.label})` : ""}](${d.link})`;
const nextAgendas = commissionersDocs.find((i) => i.dateISO.slice(0, 10) === meetingDay)?.agendas ?? [];
const nextAgendaLinks = nextAgendas.length
  ? nextAgendas.map((d) => docLink("agenda posted", d)).join(" · ")
  : `[agendas](${meeting.source})`;
const latestCommissioners = [
  ["agendas", "agenda"],
  ["resolutions", "resolutions"],
  ["minutes", "minutes"],
]
  .map(([kind, noun]) => {
    // The next meeting's agenda is already linked on the "Next up" line.
    const item = commissionersDocs.find(
      (i) => i[kind]?.length && !(kind === "agendas" && i.dateISO.slice(0, 10) === meetingDay)
    );
    const day = item?.dateLabel.replace(/, \d{4}$/, "");
    return item ? item[kind].map((d) => docLink(`${noun}, ${day}`, d)).join(" · ") : null;
  })
  .filter(Boolean)
  .join(" · ");

const SOURCES = {
  Schools: [
    D.boardSource ?? `${SCH.board.name} — ${SCH.board.url}`,
    `District news — ${SCH.newsUrl}`,
    `${SCH.mascot} / MaxPreps — ${ATH.maxpreps}`,
    ...(D.librarySource ? [D.librarySource] : []),
    `${SCH.district} Facebook — ${SCH.facebook}`,
  ],
  "Local Government": [
    "Commissioners agendas/minutes — https://commissioners.warrencountyohio.gov/News/AgendaMinutes/Index",
    D.citySource ?? `${GOV.city.name} — ${GOV.city.newsUrl}`,
    `${GOV.township.name} (covers ${GOV.township.covers}) — ${GOV.township.url}`,
  ],
  "Around Town": D.aroundTownSources ?? [],
  "Caesar Creek": D.caesarCreekSources ?? [],
  "Public Safety": [
    `${GOV.township.fire.name} (${GOV.township.fire.area}) — ${GOV.township.fire.url} · Facebook: ${GOV.township.facebook}`,
    "Sheriff — https://sheriff.warrencountyohio.gov/",
    "Prosecutor press — https://prosecutor.warrencountyohio.gov/Public/Press/Index",
  ],
  Headlines: D.headlineSources ?? [],
};

// Several data files are hand- or OCR-written and are not schema-validated.
// A missing URL used to interpolate as `](undefined)`, publishing a 404 under
// an authoritative label. Drop the link instead of shipping a broken one.
const link = (label, url) => (url ? `[${label}](${encodeURI(String(url)).replace(/\(/g, "%28").replace(/\)/g, "%29")})` : label);

const listSrc = (section) => (SOURCES[section] || []).map((s) => `  - ${s}`).join("\n");
const eventsBlock = soon.length
  ? soon.map((e) => `- **${e.dateLabel}** — ${e.title} (${e.venue})${e.source ? ` — ${link("details", e.source)}` : ""}${e.registrationUrl ? ` — ${link("register", e.registrationUrl)}` : ""}`).join("\n")
  : "- (no dated events in the window — see the full calendar)";

// Seasonal pull-out: point readers at /trick-or-treat/ while it has upcoming events.
const trickOrTreatCount = events.items
  .filter((e) => (e.tags ?? []).includes("trick-or-treat") && e.dateISO)
  .filter((e) => new Date(e.endISO ?? e.dateISO) >= todayStart).length;
// Holiday Lights guide: promoted inside its season window when it has anything in it.
let holidayLine = "";
try {
  const hl = JSON.parse(readFileSync(dataFile("holiday-lights.json"), "utf8"));
  const todayStr = todayStart.toLocaleDateString("sv-SE", { timeZone: "America/New_York" });
  const s = hl.season ?? {};
  const inSeason = s.showFrom && s.showUntil && todayStr >= s.showFrom && todayStr <= s.showUntil;
  const displays = (hl.items ?? []).filter((d) => d?.name && (!d.endDate || d.endDate >= todayStr)).length;
  const holidayEvents = events.items
    .filter((e) => (e.tags ?? []).includes("holiday") && e.dateISO)
    .filter((e) => new Date(e.endISO ?? e.dateISO) >= todayStart).length;
  if (inSeason && displays + holidayEvents > 0) {
    holidayLine = `\n**Holiday Lights Guide:** Christmas light displays and holiday events in and around ${town.name} — [see the guide](/holiday-lights/).\n`;
  }
} catch { /* guide data missing: no pointer */ }
const seasonalLine = (trickOrTreatCount
  ? `\n**Trick-or-Treat Guide:** ${trickOrTreatCount} trick-or-treat ${trickOrTreatCount === 1 ? "event" : "events"} in and around ${town.name}, night by night — [see the guide](/trick-or-treat/).\n`
  : "") + holidayLine;

// NWS active alerts, fetched by refresh:weather. null = the alerts check itself
// failed (unknown), [] = checked and clear. Never claim "no alerts" on null.
const alerts = weather ? weather.alerts : null;
const alertsLine = Array.isArray(alerts)
  ? (alerts.length
      ? `\n**Alerts:** ` + alerts.map((a) => `${a.event}${a.headline ? ` — ${a.headline}` : ""}`).join("; ")
      : "\nNo NWS alerts in effect.")
  : "\nAlert status unavailable this morning — check the NWS link below.";
const alertsSafety = Array.isArray(alerts)
  ? (alerts.length
      ? `NWS alerts in effect: ` + alerts.map((a) => `**${a.event}**${a.headline ? ` (${a.headline})` : ""}`).join("; ") + "."
      : "No NWS weather alerts are in effect this morning.")
  : "NWS alert status could not be checked this morning.";

// Road work: ODOT's own text for state routes near the village, and the
// county engineer's closure-release titles (countywide) with their PDFs.
const fmtShort = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// Length budget: the whole brief should stay under ~1,500 words. The prose is
// written fresh each day; the auto-filled lists below are what used to push
// editions past 2,500, so each list is capped and long source text clipped.
const clip = (text = "", words = 25) => {
  const w = String(text).replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  return w.length <= words ? w.join(" ") : w.slice(0, words).join(" ").replace(/[,;:.…\s]+$/, "") + "…";
};
// Facebook post text can carry raw links (e.g. a Smore newsletter URL, which
// the privacy gate rejects). Each item already links its post, so drop them.
const noUrls = (s = "") => String(s).replace(/🔗\s*/gu, "").replace(/\bhttps?:\/\/\S+/gi, "").replace(/\s{2,}/g, " ").trim();
// A Facebook post whose only text is a link (e.g. a shared newsletter URL)
// renders as an empty "— (post)" line once URLs are stripped; skip it.
const hasText = (p) => /[\p{L}\p{N}]/u.test(noUrls(`${p.title ?? ""} ${p.excerpt ?? ""}`));
fbAthletics = fbAthletics.filter(hasText);
fbSchools = fbSchools.filter(hasText);
fbCaesarCreek = fbCaesarCreek.filter(hasText);
fbTownship = fbTownship.filter(hasText);
fbWcpd = fbWcpd.filter(hasText);
fbWcpdFriends = fbWcpdFriends.filter(hasText);
fbCity = fbCity.filter(hasText);
fbLibrary = fbLibrary.filter(hasText);
fbChamber = fbChamber.filter(hasText);
const roadsOhgo = roads.filter((r) => r.source === "ohgo");
const roadsCounty = roads.filter((r) => r.source === "engineer");
const roadsBlock = roads.length
  ? [
      roadsOhgo.length ? `**Road work near ${town.name}** (ODOT, within about 8 miles):\n` +
        roadsOhgo.map((r) => `- **${r.route}** — ${r.status === "Closed" ? "closed" : "lane restrictions"}${r.endISO ? ` through ${fmtShort(r.endISO)}` : ""}. ${clip(r.description, 22)}`).join("\n") : "",
      roadsCounty.length ? `**County road closures** (Warren County Engineer, countywide):\n` +
        roadsCounty.slice(0, 3).map((r) => `- ${r.startISO > iso ? "Starting" : "Began"} ${fmtShort(r.startISO)}: ${link(r.title, r.link)}${r.endISO ? ` (through ${fmtShort(r.endISO)})` : r.startISO > iso ? "" : " (see release for duration)"}`).join("\n") : "",
    ].filter(Boolean).join("\n\n") + `\n\nSource: ${link("OHGO", "https://www.ohgo.com/")} · ${link("County Engineer releases", "https://engineer.warrencountyohio.gov/Information/NewsReleases/Index")}`
  : null;

// Village and township notices, verbatim titles and synopses.
const noticesBlock = notices.length
  ? `**Official notices** (past two weeks):\n` +
    notices.slice(0, 4).map((n) => `- **${fmtShort(n.dateISO)}, ${n.issuer}** — ${link(n.title, n.link)}${n.summary ? `: ${clip(n.summary, 20)}` : ""}`).join("\n")
  : null;

// North Warren County Transportation Plan: new or updated items on the
// project site in the past 7 days (titles verbatim). The plan is weighing an
// I-75-to-I-71 connection along US 42/S.R. 73 through Waynesville, so any new
// material is worth a line in Local government.
const nwctpBlock = (() => {
  const since = new Date(todayStart.getTime() - 7 * 86400000).toLocaleDateString("sv-SE", { timeZone: "America/New_York" });
  const recent = (nwctp?.changes ?? []).filter((c) => c.date >= since && c.kind !== "removed");
  if (!recent.length) return null;
  return `**North Warren County Transportation Plan** — new or updated on the ${link("project site", nwctp.hub)} this week:\n` +
    recent.map((c) => `- ${fmtShort(c.date)}: ${c.link ? link(c.title, c.link) : c.title}${c.kind === "updated" ? " (updated)" : ""}`).join("\n");
})();

// Museum at the Friends Home sessions in the coming week, times from its
// booking calendar. Sold-out sessions are listed as sold out, not hidden.
const museumSoon = museumEvents.filter((m) => {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(m.startISO));
  return d >= iso && d <= new Date(Date.parse(`${iso}T12:00:00Z`) + 7 * 86400000).toISOString().slice(0, 10);
});
const museumBlock = museumSoon.length
  ? `**Museum at the Friends Home** (next 7 days; book on the museum's site):\n` +
    museumSoon.map((m) => `- **${m.dateLabel}** — ${link(m.title, m.link)}${m.soldOut ? " (sold out)" : ""}${m.location ? ` — ${m.location}` : ""}`).join("\n")
  : null;

// Building permits: the county's monthly report, shown for a week after a new
// month's report first appears. Always states the 5-6 week lag. Residential
// entries carry a street name only (no house number, no names).
const PERMITS_SHOW_DAYS = 7;
const permitsBlock = (() => {
  const items = permits?.items ?? [];
  if (!D.permits || !items.length || !permits.firstSeen) return null;
  const age = (Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${permits.firstSeen}T12:00:00Z`)) / 86400000;
  if (age < 0 || age >= PERMITS_SHOW_DAYS) return null;
  const dollars = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
  const total = items.reduce((t, i) => t + (i.cost ?? 0), 0);
  const notable = items.filter((i) => i.type === "Commercial" || (i.cost ?? 0) >= 25000);
  return [
    `**Building permits, ${permits.reportLabel}** — ${items.length} permit${items.length === 1 ? "" : "s"} issued in Wayne Township and the villages of Waynesville and Corwin` +
      `${total ? `, ${dollars(total)} in listed project costs` : ""}. The Warren County Building Department posts each month's report about five to six weeks after the month ends, so these are not new filings. ${link("Full report", permits.reportUrl)}`,
    ...notable.map((i) => `- **${fmtShort(i.issuedISO)}** — ${i.projectName ? `${i.projectName}, ` : ""}${i.location} (${i.jurisdiction}): ${i.description}${i.cost ? ` — ${dollars(i.cost)}` : ""}`),
  ].join("\n");
})();

const safetyBlock = prosecutorItems.length
  ? `From the Warren County Prosecutor's Office, released in the past week:\n` +
    prosecutorItems.map((p) => `- **${p.dateLabel}** — ${p.title} (${link("release", p.link)})`).join("\n") +
    `\n\n${alertsSafety} Check:`
  : `${alertsSafety} TODO — road closures, sheriff/prosecutor news (handle with care). Check:`;

const obituariesBlock = obituaries.length
  ? obituaries.map((o) => `- **${o.name}** — ${o.dateRange} (${link("tribute", o.link)})`).join("\n")
  : null;

// sports.json dateISO values are naive ET wall-clock strings (no offset),
// scraped from MaxPreps' Eastern-time schedule pages. Parse as UTC and
// format as UTC so the printed time matches the source digits on ANY
// machine — the previous America/New_York conversion silently shifted
// every game time by 4-5 hours when run on a UTC machine (GitHub Actions).
const fmtGameDate = (iso) =>
  new Date(iso + "Z").toLocaleString("en-US", {
    weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC",
  }).replace(",", " ·");

const sportsResultsBlock = sports.results.length
  ? sports.results.map((g) =>
      `- **${g.sport} (${g.level})** — ${town.name} ${g.wayneScore}, ${g.opponent} ${g.opponentScore}${g.sport === "Volleyball" ? " (sets)" : ""}${g.isHome === true ? " (Home)" : g.isHome === false ? " (Away)" : ""} — ${link("box score", g.link)}`
    ).join("\n")
  : null;
// sports.json can be served from cache on the staleness path, so re-filter by
// date here too — "Upcoming" must never contain a game that has been played.
const nowFakeET = new Date(
  new Date().toLocaleString("sv-SE", { timeZone: "America/New_York" }).replace(" ", "T") + "Z"
);
sports.upcoming = (sports.upcoming ?? []).filter(
  (g) => !g.dateISO || new Date(g.dateISO + "Z") >= new Date(nowFakeET.getTime() - 3 * 3600e3)
);
const sportsUpcomingBlock = sports.upcoming.length
  ? sports.upcoming.map((g) =>
      `- **${g.sport} (${g.level})** — ${g.canceled ? "**canceled:** " : ""}${g.scrimmage ? "scrimmage " : ""}${g.isHome === false ? "@" : "vs"} ${g.opponent}, ${fmtGameDate(g.dateISO)} — ${link("details", g.link)}`
    ).join("\n")
  : null;
// Swimming & diving (swimmeet.com): team place at invitationals and
// championship meets. Dual meets aren't posted there.
const ord = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
const swimDate = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const swimResults = (swimming.results ?? []).filter((r) => r.places?.length).map((r) =>
  `- **Swimming & Diving** — ${r.meet}: ${r.places.map((p) => `${p.team} ${ord(p.place)} of ${p.of}${p.score ? ` (${p.score} pts)` : ""}`).join(", ")} — ${link("results", r.link)}`);
const swimUpcoming = (swimming.upcoming ?? []).filter((m) => m.endISO >= nowFakeET.toISOString().slice(0, 10)).map((m) =>
  `- **Swimming & Diving** — ${m.meet}, ${m.city}, ${swimDate(m.dateISO)}${m.endISO !== m.dateISO ? `–${swimDate(m.endISO).replace(/^\w+, /, "")}` : ""} — ${link("meet page", m.link)}`);
const allResults = [sportsResultsBlock, ...swimResults].filter(Boolean).join("\n") || null;
const allUpcoming = [sportsUpcomingBlock, ...swimUpcoming].filter(Boolean).join("\n") || null;
const sportsBlock = (allResults || allUpcoming || fbAthletics.length || athleticsNews.length)
  ? [
      allResults ? `**Results**\n${allResults}` : null,
      allUpcoming ? `**Upcoming**\n${allUpcoming}` : null,
      fbAthletics.length
        ? `**From ${ATH.shortName} on Facebook**\n` +
          fbAthletics.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
        : null,
      athleticsNews.length
        ? `**From the ${ATH.shortName} website**\n` +
          athleticsNews.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("story", p.link)})`).join("\n")
        : null,
    ].filter(Boolean).join("\n\n")
  : null;

// library-events.json can be served from cache on the staleness path, so drop
// anything dated before today: a cached feed must not print yesterday's story
// times as today's. dateISO is a naive ET wall-clock string mislabelled "Z",
// so compare the calendar-date part only.
const libraryUpcoming = libraryEvents.filter((e) => !e.dateISO || e.dateISO.slice(0, 10) >= iso);
// Sign-up details come from the calendar copy of the same program (same link).
const signupByLink = new Map(libraryCalendar.filter((c) => c.signup?.required).map((c) => [c.link, c.signup]));
const signupNote = (sg) => sg ? ` (registration required${sg.inPerson ? ", in person" : ""}${sg.cost ? `, ${sg.cost}` : ""})` : "";
const libraryBlock = libraryUpcoming.length
  ? libraryUpcoming.slice(0, 5).map((e) => `- **${e.dateLabel}** — ${link(e.title, e.link)}${signupNote(signupByLink.get(e.link))}`).join("\n") +
    (libraryUpcoming.length > 5 ? `\n- ${link(`${libraryUpcoming.length - 5} more programs on the library calendar`, D.libraryCalendarUrl)}` : "")
  : null;

// Sign-up reminders: library and Caesar Creek programs that need registration
// and happen in the next 7 days, or whose registration opens in the next 3.
// Same rules as signupReminders() in src/lib/events.js (the events page box).
const addDaysISO = (n) => new Date(new Date(iso + "T12:00:00Z").getTime() + n * 86_400_000).toISOString().slice(0, 10);
const etISO = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const fmtShortDay = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
// Programs already listed in the library block carry their note there.
const inLibraryBlock = new Set(libraryUpcoming.slice(0, 5).map((e) => e.link));
const signupSoon = [...libraryCalendar, ...caesarCreekEvents]
  .filter((e) => e.signup?.required && e.dateISO && etISO(e.dateISO) >= iso && !inLibraryBlock.has(e.link))
  .map((e) => {
    const s = e.signup, day = etISO(e.dateISO);
    let when;
    if (s.opens && s.opens > iso) { if (s.opens > addDaysISO(3)) return null; when = `registration opens ${fmtShortDay(s.opens)}`; }
    else if (s.deadline && s.deadline >= iso) when = `sign up by ${fmtShortDay(s.deadline)}`;
    else if (day <= addDaysISO(7)) when = "registration required";
    else return null;
    const how = [s.inPerson && "in person", s.cost].filter(Boolean).join(", ");
    return { e, day, line: `${when}${how ? ` (${how})` : ""}` };
  })
  .filter(Boolean)
  .sort((a, b) => a.day.localeCompare(b.day));
const signupBlock = signupSoon.length
  ? signupSoon.slice(0, 3).map(({ e, line }) => `- **${e.dateLabel}** — ${link(e.title, e.link)}: ${line}`).join("\n")
  : null;

// Facebook is robots-blocked, so the writer can't open the posts — the excerpt
// here carries the substance, reproduced from the district's own post and
// attributed to it, with a link back.
const fbBlock = fbSchools.length
  ? `**From ${SCH.district} on Facebook**\n` +
    fbSchools.slice(0, 3).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : null;

const fbCaesarBlock = fbCaesarCreek.length
  ? "**From Caesar Creek State Park on Facebook**\n" +
    fbCaesarCreek.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : null;

// The Park District's own page first; the volunteer Friends group only when
// the official page has nothing recent.
const fbWcpdBlock = fbWcpd.length
  ? "**From Warren County Park District on Facebook**\n" +
    fbWcpd.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : fbWcpdFriends.length
  ? "**From Friends of Warren County Park District on Facebook**\n" +
    fbWcpdFriends.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : null;

// Wayne Township's page carries fire department posts (burn rules, safety,
// events) along with roads, zoning and trustees, so it sits in Local government.
const fbTownshipBlock = fbTownship.length
  ? `**From ${GOV.township.name} on Facebook**\n` +
    fbTownship.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : null;

// The city government's own page (Lebanon): city news, closings and events.
const fbCityBlock = fbCity.length
  ? `**From ${GOV.city.name} on Facebook**\n` +
    fbCity.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : null;
const fbLibraryBlock = fbLibrary.length
  ? `**From ${D.libraryName} on Facebook**\n` +
    fbLibrary.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : null;
const fbChamberBlock = fbChamber.length
  ? `**From the ${town.chamber?.name ?? "chamber of commerce"} on Facebook**\n` +
    fbChamber.slice(0, 2).map((p) => `- **${p.dateLabel}** — ${clip(noUrls(`${p.title} ${p.excerpt}`), 30)} (${link("post", p.link)})`).join("\n")
  : null;

// Delays and closings go first, above everything else. From the district news
// page (closings.json) and the district's Facebook posts, last 36 hours only.
const closingCutoff = Date.now() - CLOSING_WINDOW_HOURS * 3600_000;
const closingItems = [
  ...closings.map((c) => ({ label: `posted ${c.posted.replace(/^(\w)(\w+)/, (_, a, b) => a + b.toLowerCase())}`, text: c.title, link: c.link, src: "district news" })),
  ...fbSchools
    .filter((p) => Date.parse(p.date) >= closingCutoff && isScheduleChange(`${p.title} ${p.excerpt}`))
    .map((p) => ({ label: `posted ${p.dateLabel}`, text: clip(noUrls(`${p.title} ${p.excerpt}`), 30), link: p.link, src: "Facebook" })),
];
const closingsBlock = closingItems.length
  ? "<!-- Editor note (stripped before publication): make this the lead item. Confirm the day in the district's post first; a post can be about a later date. -->\n" +
    `**${SCH.district} schedule change**\n` +
    closingItems.map((c) => `- ${c.text} (${c.label}; ${link(c.src, c.link)})`).join("\n")
  : null;

// The Merchants feed sometimes carries a single-day time for an event the
// village calendar lists in full (Hearthwarming: feed "Fri 11–5", calendar
// "Fri & Sat 11–8, Sun noon–5"). Two different hours on one page is worse than
// one, and events.json is hand-verified, so the calendar wins: drop any feed
// item whose title matches a calendar event on the same dates.
const normT = (t = "") => t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const onCalendar = (e) => {
  const day = String(e.dateISO ?? "").slice(0, 10);
  return events.items.some((c) => {
    if (!c.dateISO || !day) return false;
    const start = new Date(c.dateISO).toISOString().slice(0, 10), end = new Date(c.endISO ?? c.dateISO).toISOString().slice(0, 10);
    const a = normT(c.title), b = normT(e.title);
    return day >= start && day <= end && (a.includes(b) || b.includes(a));
  });
};
shopsEvents = shopsEvents.filter((e) => !onCalendar(e));
const shopsBlock = shopsEvents.length
  ? shopsEvents.map((e) => `- **${e.dateLabel}** — ${link(e.title, e.link)}`).join("\n")
  : null;

// ODNR stores a meeting point in locationName, but it is free text: sometimes a
// place ("Nature Center"), sometimes a whole sentence that repeats the summary
// ("Meet at Pioneer Village."). Only the short place-like values are worth
// printing; the rest would just duplicate the line beside it.
const meetingPoint = (e) => {
  const m = e.meetAt;
  if (!m || m.length > 45 || /^meet\b/i.test(m)) return null;
  if (e.summary && e.summary.toLowerCase().includes(m.toLowerCase())) return null;
  return m;
};

const caesarBlock = caesarSoon.length
  ? caesarSoon.map((e) => {
      const where = meetingPoint(e);
      return `- **${e.dateLabel}** — ${link(e.title, e.link)}${where ? ` (${where})` : ""}`;
    }).join("\n")
  : null;

// Election block: runs from the registration deadline through three days after
// election day. Hours and issues are the Board of Elections' own; candidate
// lists and results are linked (the state hosts them and blocks scraping).
const electionBlock = (() => {
  const el = elections?.election;
  if (!el?.dateISO) return null;
  const dayMs = 86400000;
  const daysTo = Math.round((Date.parse(el.dateISO) - Date.parse(iso)) / dayMs);
  if (daysTo > 45 || daysTo < -3) return null;
  const fmt = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const lines = [];
  if (daysTo < 0) {
    lines.push(`**${el.label}** — unofficial results: ${elections.resultsUrl ? link("Warren County results", elections.resultsUrl) : "check the Board of Elections site"}.`);
    return lines.join("\n");
  }
  if (daysTo === 0) {
    lines.push(`**Election Day.** Polls are open ${el.pollsHours}. Results after polls close: ${elections.resultsUrl ? link("Warren County results", elections.resultsUrl) : link("Board of Elections", "https://vote.warrencountyohio.gov/")}.`);
  } else {
    const head = `**${el.label}** — ${daysTo} day${daysTo === 1 ? "" : "s"} away.`;
    const today = el.earlyVoting.find(([a, b]) => iso >= a && iso <= b);
    const next = el.earlyVoting.find(([a]) => a > iso);
    let ev = "";
    if (today) ev = ` Early voting is open today, ${today[2]}, at the ${el.earlyVotingLocation}.`;
    else if (next) ev = ` Early voting ${el.earlyVoting[0][0] > iso ? "begins" : "resumes"} ${fmt(next[0])} (${next[2]}) at the ${el.earlyVotingLocation}.`;
    else ev = ` Early voting has ended; polls open ${el.pollsHours} on ${fmt(el.dateISO)}.`;
    const reg = el.registrationDeadline?.dateISO === iso ? ` Today is the last day to register or update your address (${el.registrationDeadline.hours}).` : "";
    const abs = el.absenteeRequestDeadline && iso <= el.absenteeRequestDeadline && daysTo <= 14
      ? ` The last day to request an absentee ballot is ${fmt(el.absenteeRequestDeadline)}.` : "";
    lines.push(head + reg + ev + abs + ` ${link("Full schedule", el.noticeUrl)}.`);
  }
  const ours = (elections.issues ?? []).filter((i) => D.ballotField && i[D.ballotField]);
  const others = (elections.issues ?? []).length - ours.length;
  if (ours.length) {
    // Titles are the board's file labels; the leading number is its file order,
    // not necessarily the issue number printed on the ballot, so it is dropped.
    lines.push(`Statewide and countywide issues on the ballot, as labeled on the Board of Elections' issue list:`);
    for (const i of ours) lines.push(`- ${i.title} (${link("ballot language", i.link)})`);
  }
  if (others > 0) lines.push(`${others} other local issue${others === 1 ? "" : "s"} appear only on ballots elsewhere in the county. ${link("All issues", elections.sources?.issues ?? "https://vote.warrencountyohio.gov/CandIssues/UpcomingIssues/Index")} · ${link("candidates", elections.sources?.candidates ?? "https://vote.warrencountyohio.gov/CandIssues/UpcomingCandidates/Index")}`);
  return lines.join("\n");
})();

const villageMinutesBlock = villageMinutes?.meetingDateLabel
  ? [
      `**Village Council** — minutes of the ${villageMinutes.meetingDateLabel} meeting (posted as part of the ${villageMinutes.agendaDateLabel} agenda packet)` +
      `${villageMinutes.calledToOrder ? `, called to order ${villageMinutes.calledToOrder}` : ""}` +
      `${villageMinutes.adjourned ? `, adjourned ${villageMinutes.adjourned}` : ""}` + ":",
      ...(villageMinutes.votes ?? []).map((v) => `- ${v.context} *(Motion: ${v.motion}, Second: ${v.second}, Roll Call: ${v.rollCall})*`),
      // Only the first few votes are stored. Saying so beats implying the list
      // is the meeting's complete formal record.
      villageMinutes.voteCountTotal > (villageMinutes.votes ?? []).length
        ? `*(${villageMinutes.voteCountTotal - villageMinutes.votes.length} further recorded vote(s) not shown — see the full packet.)*`
        : "",
      link("full agenda/minutes packet", villageMinutes.link),
    ].join("\n")
  : null;

// A board recap is written up once, in the brief that follows the meeting.
// RECAP_MAX_AGE_DAYS keeps a recap from resurfacing in every edition for weeks
// after the meeting; drop the file (or let the next one replace it) once used.
const RECAP_MAX_AGE_DAYS = 21;
const recapFresh = (() => {
  if (!boardRecap?.meetingDate) return false;
  const age = (Date.now() - new Date(boardRecap.meetingDate).getTime()) / 86400000;
  return age >= 0 && age <= RECAP_MAX_AGE_DAYS;
})();

// NOTE: never copy links out of the district's recap newsletter — they are
// per-recipient tracking URLs with the subscriber's email address encoded in
// them. Link to BoardDocs instead, as this block does.
const boardRecapBlock = recapFresh
  ? [
      `**${boardRecap.body}** — from the district's recap of the ${boardRecap.meetingDateLabel} meeting` +
        `${boardRecap.attendanceNote ? ` (${boardRecap.attendanceNote})` : ""}:`,
      ...(boardRecap.lead ?? []).map((t) => `- ${t}`),
      ...(boardRecap.finance ?? []).map((t) => `- ${t}`),
      ...(boardRecap.operations ?? []).map((t) => `- ${t}`),
      boardRecap.nextMeeting
        ? `\nNext meeting: **${boardRecap.nextMeeting.label}**, ${boardRecap.nextMeeting.location}.`
        : "",
      link("full agenda and minutes on BoardDocs", boardRecap.boardDocs),
    ].filter(Boolean).join("\n")
  : null;

// A recap newly posted on the district's Board of Education page (read by
// fetch-board-recap.mjs) goes to the writer as an editor note, flagged on the
// day it is first seen and the day after (in case that day's run missed it).
const recapFeedNote = (() => {
  if (!recapFeed?.text || recapFeed.seeded || !recapFeed.firstSeen) return null;
  const todayET = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const ageDays = (Date.parse(todayET) - Date.parse(recapFeed.firstSeen)) / 86400000;
  if (ageDays < 0 || ageDays > 1) return null;
  return `<!-- Editor note (stripped before publication): NEW ${SCH.short} Board of Education recap (${recapFeed.meetingDateLabel} meeting), posted on the district's Board of Education page. ` +
    `Skip it if yesterday's brief already covered this meeting. Otherwise use it in Schools and/or as a lead item: the most newsworthy decisions (levies, finances, contracts, policy, staffing, construction) first, ` +
    `facts only as the recap states them, attributed to "the district's board meeting recap". Name only board members and district staff in their public roles; never name students, community members who spoke, or private individuals (name a donating business instead of a person). ` +
    `Cite "${SCH.short} Board Meeting Recap (${recapFeed.meetingDateLabel})" and link ${recapFeed.page} — never a smore.com link. Delete this note when done.\n\n` +
    recapFeed.text.replace(/-->/g, "—>") + "\n-->";
})();

const boardRecapSchoolsBlock = recapFresh && (boardRecap.schools ?? []).length
  ? `**From the ${boardRecap.meetingDateLabel} board meeting**\n` +
    boardRecap.schools.map((t) => `- ${t}`).join("\n")
  : null;

const weatherBlock = weather && weather.tempF != null
  ? [
      `**${weather.periodName ?? "Today"}:** ${weather.tempF}°F, ${weather.condition} (high ${weather.highF}° / low ${weather.lowF}°)`,
      weather.outlook?.length
        ? `\n**Outlook:**\n${weather.outlook.map((d) =>
            `- **${d.dayLabel}** — high ${d.highF}°${d.lowF !== null ? ` / low ${d.lowF}°` : ""}, ${d.condition}`
          ).join("\n")}`
        : "",
      alertsLine,
      `\nSource: [National Weather Service](${NWS_URL})`,
    ].join("\n")
  : null;

// Recurring Friday series: the weekend's events from every feed, by day.
const weekendBlock = isFridayET(now)
  ? buildWeekendPlanner({
      iso, link,
      events: events.items, caesar: caesarCreekEvents, library: libraryUpcoming, shops: shopsEvents,
      museum: museumEvents, sports: sports.upcoming, weather, libraryName: D.libraryName,
    })
  : null;

// Recurring Wednesday series: What We Do Wednesday spotlights one Waynesville
// News feature (src/data/what-we-do.json); the pick is logged after the draft
// is written so the rotation moves on.
const whatWeDo = isWednesdayET(now) ? await readJSON("src/data/what-we-do.json").catch(() => null) : null;
const wwdPick = whatWeDo ? pickFeature(whatWeDo, iso) : null;
const wwdBlock = wwdPick ? featureSection(wwdPick, town.siteUrl) : null;

// Standing reader call-out at the foot of every brief. Questions go to the
// editor's inbox; answers run in later editions once the editor has checked them.
const ASK_SUBJECT = "Ask the Brief";
const askBlock = `Wondering about a road project, a new building or something you heard? ` +
  `[Email the editor](mailto:${town.publisher.email}?subject=${encodeURIComponent(ASK_SUBJECT)}) with "${ASK_SUBJECT}" in the subject line. ` +
  `We answer the best ones in the Brief, and we never print your name without asking.`;

const candidateBlock = suggested.length
  ? suggested.slice(0, 4).map((h) => {
      // Always quote the publisher's headline. The excerpt is extra context,
      // appended unquoted — never a substitute for the title, which is how
      // lede sentences ("The 32-year-old was pronounced dead at the scene")
      // and "send flowers and sign the guestbook" reached Local headlines.
      const url = h.sourceUrl || h.link;
      const extra = h.excerpt && h.excerpt.trim() && h.excerpt.trim() !== h.title.trim()
        ? ` ${clip(h.excerpt, 25)}`
        : "";
      return `- "${h.title}"${h.source ? ` — ${h.source}` : ""}, ${link("full story", url)}.${extra}`;
    }).join("\n")
  : listSrc("Headlines");

const draft = `---
title: "TODO — headline for ${longDate}"
date: ${iso}
dek: "TODO — one-line summary of today's brief."
demo: false
published: false
---

<!--
  UNPUBLISHED (published: false = hidden from the site). This is your draft.
  Auto-filled: weather = ${weather ? `${weather.tempF}° ${weather.condition}` : "n/a"}, the events list,
  the next meeting, and candidate headlines below.
  TO PUBLISH (easiest on github.com — no terminal):
    1) fill each TODO with a real, sourced item using the links,
    2) set the title and dek,
    3) delete this comment,
    4) change published: false  ->  published: true, and commit.
  QA: names/dates verified, links resolve.
  LENGTH: keep the whole brief under 1,500 words. Lead items 2–3 sentences
  each; each section narrative 2–4 sentences. Don't repeat in prose what a
  list below already says.
  Write for readers, not editors: no notes about how data was gathered or
  checked. Where a time or detail is missing, say "check the event's website
  for times" (or similar), not "not published" or "confirm before printing".
-->

## Weather
${weatherBlock ?? `TODO — weather unavailable this morning; check ${NWS_URL}`}

## This morning in ${town.name}
${closingsBlock ? `\n${closingsBlock}\n` : ""}${editorTips.length ? `\n<!-- Editor note (stripped before publication): facts from the editor for this edition. Use them as written, attributed to the named source, and delete this note.\n${editorTips.map((t) => `- [${t.section ?? "Any section"}] ${t.text}${t.source ? ` (link: ${t.source})` : ""}`).join("\n")}\n-->\n` : ""}
1. TODO — lead item (schools first). *(link the source)*
2. TODO — second item. *(link the source)*
3. TODO — third item. *(link the source)*
${weekendBlock ? `\n## Weekend planner\n${weekendBlock}\n` : ""}
## Schools
TODO — ${SCH.short} board, ${SCH.mascot}, closings, library programs. Check:
${listSrc("Schools")}
${recapFeedNote ? `\n${recapFeedNote}\n` : ""}${boardRecapSchoolsBlock ? `\n${boardRecapSchoolsBlock}\n` : ""}${fbBlock ? `\n${fbBlock}\n` : ""}${libraryBlock ? `\n**Library programs** (${D.libraryName})\n${libraryBlock}\n` : ""}${fbLibraryBlock ? `\n${fbLibraryBlock}\n` : ""}${signupBlock ? `\n**Sign up soon** (registration needed; full list on /events/)\n${signupBlock}\n` : ""}
${sportsBlock ? `\n## This week in sports\n${sportsBlock}\n` : ""}
## Local government
Next up: **${meeting.body}**, ${meeting.whenLabel} — ${nextAgendaLinks}.${latestCommissioners ? `\nLatest posted by the commissioners: ${latestCommissioners}.` : ""}
Also next up: **${townshipMeeting.body}**, ${townshipMeeting.whenLabel}, ${townshipMeeting.location}${latestAgenda ? ` — ${link(`latest posted agenda: ${latestAgenda.title}, ${latestAgenda.dateLabel}`, latestAgenda.link)}` : ` — [agendas](${townshipMeeting.source})`}.
${cityMeetingLine}TODO — ${GOV.city.kind} council & county items, each linked to the agenda/minutes. Check:
${listSrc("Local Government")}
${imaginePosts.length ? `<!-- Editor note (stripped before publication): recent posts in the Imagine Lebanon Facebook group, a citizens' discussion group. Nothing here is published unless you write it. Good for story leads. Use the main source whenever one exists: when a post points to something newsworthy (a public meeting, a city proposal, a project), get the facts from the city's, county's or organizer's own page, agenda or packet and cite that. Only when something comes directly from a post and no main source has it, attribute it to the Imagine Lebanon Facebook group and link the post. Members are private residents: never name a member (unless they're a public official speaking in that role), and don't report a post's opinions as news. Delete this note when done.\n${imaginePosts.slice(0, 6).map((p) => `- ${p.dateLabel}: ${noUrls(`${p.title} ${p.excerpt ?? ""}`).replace(/-->/g, "—>").slice(0, 400)} (link: ${p.link})`).join("\n")}\n-->\n` : ""}${noticesBlock ? `\n${noticesBlock}\n` : ""}${fbCityBlock ? `\n${fbCityBlock}\n` : ""}${fbTownshipBlock ? `\n${fbTownshipBlock}\n` : ""}${nwctpBlock ? `\n${nwctpBlock}\n` : ""}${electionBlock ? `\n${electionBlock}\n` : ""}${villageMinutesBlock ? `\n${villageMinutesBlock}\n` : ""}${boardRecapBlock ? `\n${boardRecapBlock}\n` : ""}

## Around town
TODO — ${D.aroundTownPrompt ?? "new businesses, the antiques district"}. Check:
${listSrc("Around Town")}
<!-- Editor note (stripped before publication): occasionally write a free \`## Business spotlight\` section — a short editorial profile of a local business. It's coverage, not sponsorship: never tied to the paid Supporters list, and labeled as a spotlight. -->
${museumBlock ? `\n${museumBlock}\n` : ""}${permitsBlock ? `\n${permitsBlock}\n` : ""}${shopsBlock ? `\n**${D.shopsLabel}\n${shopsBlock}\n` : ""}${fbChamberBlock ? `\n${fbChamberBlock}\n` : ""}${fbWcpdBlock ? `\n${fbWcpdBlock}\n` : ""}

${caesarBlock || fbCaesarBlock ? `\n## Caesar Creek State Park\n${caesarBlock ? `Naturalist programs at the park, about five miles east of the village, over the next ${CAESAR_WINDOW_DAYS} days. Check each program's page for meeting points and any changes. ` : ""}Check:\n${listSrc("Caesar Creek")}\n${caesarBlock ? `\n${caesarBlock}\n` : ""}${fbCaesarBlock ? `\n${fbCaesarBlock}\n` : ""}` : ""}
## Public safety
${safetyBlock}
${listSrc("Public Safety")}
${sheriffPosts.length ? `\n<!-- Editor note (stripped before publication): recent Warren County Sheriff's Office posts on X (@WCSO_Ohio). Background only; nothing here is published unless you write it. Mention a post only if it affects ${D.sheriffArea}, or is a countywide public-safety notice readers can act on (road hazards, scams, missing persons, drug take-back days, safety events). Attribute to the Sheriff's Office and link the post. Never name a suspect or arrested person, never describe a crime beyond what the Sheriff states, and skip promotions, ceremonies and retweets. Delete this note when done.\n${sheriffPosts.slice(0, 6).map((p) => `- ${p.dateLabel}: ${noUrls(`${p.title} ${p.excerpt ?? ""}`).replace(/-->/g, "—>").slice(0, 400)} (link: ${p.link})`).join("\n")}\n-->\n` : ""}
${roadsBlock ? `\n${roadsBlock}\n` : ""}
${wwdBlock ? `## What We Do Wednesday\n${wwdBlock}\n\n` : ""}## This week's events
${eventsBlock}
${seasonalLine}
See the [full events calendar](/events/).
${obituariesBlock ? `\n## Obituaries\n${obituariesBlock}\n` : ""}
## Local headlines
${candidateBlock}

## Ask the Brief
${askBlock}
`;

await writeFile(targetPath, draft);
if (wwdPick && !(whatWeDo.history ?? []).some((h) => h.date === iso)) {
  whatWeDo.history = [...(whatWeDo.history ?? []), { date: iso, id: wwdPick.id }];
  await writeFile(dataFile("what-we-do.json"), JSON.stringify(whatWeDo, null, 2) + "\n");
  console.log(`What We Do Wednesday: ${wwdPick.name}`);
}
console.log(`Unpublished brief written: ${CONTENT_REL}/briefs/${iso}.md  (${soon.length} events, ${caesarSoon.length} Caesar Creek, next meeting ${meeting.whenLabel})`);
const scaffoldWords = draft.split(/^---$/m).slice(2).join("---").replace(/<!--[\s\S]*?-->/g, "").replace(/\(https?:\/\/[^)]*\)/g, "").split(/\s+/).filter(Boolean).length;
console.log(`Draft length before writing: ~${scaffoldWords} words of the 1,500-word budget (leaves ~${Math.max(0, 1500 - scaffoldWords)} for the written items).`);
