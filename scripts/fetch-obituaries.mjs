// Pull recent obituaries from the town's local funeral home (town.json →
// news.funeralHome; Stubbs-Conner for Waynesville), plus Legacy.com notices
// that name one of the town's hometowns (news.obituaryTowns). The funeral
// home's page 1 is sorted most-recent-first, so no pagination is needed —
// anything outside the lookback window is simply filtered out. A town with no
// funeral home set uses the Legacy.com notices alone.
// Names, dates, and the short opening line are reproduced verbatim from the
// listing; each links straight to the full tribute page. Nothing invented.
import { writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { keepOrExpire, CEILINGS } from "./lib/stale-cache.mjs";
import town, { dataFile } from "./lib/town.mjs";

const HOME = town.news.funeralHome ?? null;
const INDEX_URL = HOME?.url ?? null;
const BASE = INDEX_URL ? new URL(INDEX_URL).origin : null;
const UA = `${town.name}DailyBrief/1.0 (${town.domain})`;
const LOOKBACK_DAYS = 7;
const OUT = dataFile("obituaries.json");

// `extra` carries the partial-run fields (see main): homeDown, homeDownSince,
// homeLastGood. A full run writes homeLastGood only.
const write = (items, note, extra = {}) =>
  writeFile(OUT, JSON.stringify({ _note: note, updated: new Date().toISOString(), ...extra, items }, null, 2) + "\n");

// "Jul. 11, 1934 - Sep. 02, 2026" -> Date(Sep 02 2026), or null.
const diedFrom = (dateRange) => {
  const d = new Date(String(dateRange).split(" - ").pop().replace(/\./g, ""));
  return isNaN(d) ? null : d;
};

// "Forrest D. Bush" and "Forrest Bush" are the same person: match on first
// and last name only.
const nameKey = (n) => {
  const w = String(n).toLowerCase().replace(/["'“”‘’()]/g, " ").replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, " ").split(/\s+/).filter((x) => x && !/^[a-z]\.?$/.test(x));
  return w.length ? `${w[0]} ${w[w.length - 1]}` : "";
};

const TOWNS = town.news.obituaryTowns;
const NEWS_Q = `(${TOWNS.map((t) => `"${t}, OH"`).join(" OR ")}) obituary when:10d`;
// "Jane Doe Obituary (2026) - Waynesville, OH - Some Funeral Home - Legacy | Obituary"
const LEGACY_RE = new RegExp(`^(.+?) Obituary \\(\\d{4}\\) - (${TOWNS.join("|")}), OH - (.+?) - Legacy`);
// "Jane Doe Obituary | Some Funeral Home | Lebanon, OH - Tribute Archive"
// (town.json → news.tributeArchive; several Lebanon homes post there).
const TRIBUTE_RE = town.news.tributeArchive
  ? new RegExp(`^(.+?) Obituary \\| (.+?) \\| (${TOWNS.join("|")}), OH - Tribute Archive$`)
  : null;

async function otherHomes(cutoff, { includeHome = false } = {}) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(NEWS_Q)}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Google News HTTP ${res.status}`);
  const xml = await res.text();
  const out = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const title = (/<title>([\s\S]*?)<\/title>/.exec(item)?.[1] ?? "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
    let m = LEGACY_RE.exec(title);
    let name, town, source;
    if (m) [, name, town, source] = m;
    else if (TRIBUTE_RE && (m = TRIBUTE_RE.exec(title))) [, name, source, town] = m;
    else continue;
    // The local home's own notices are read directly above, so skip them here,
    // unless that read failed: then Legacy.com is the only way to see them.
    if (HOME && !includeHome && source.toLowerCase().includes(HOME.name.toLowerCase().split(" ")[0])) continue;
    const posted = new Date(/<pubDate>([^<]+)<\/pubDate>/.exec(item)?.[1] ?? "");
    if (isNaN(posted) || posted < cutoff) continue;
    const link = /<link>([^<]+)<\/link>/.exec(item)?.[1];
    if (!link || out.some((o) => nameKey(o.name) === nameKey(name))) continue;
    const label = posted.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
    out.push({
      name: name.replace(/[<>]/g, "").trim(),
      dateRange: `${town}, Ohio · notice posted ${label} (${source.replace(/[<>]/g, "").trim()})`,
      postedISO: posted.toISOString(),
      link,
    });
  }
  return out;
}

// The local funeral home's own list (Stubbs-Conner's markup).
async function funeralHome(cutoff) {
  const res = await fetch(INDEX_URL, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();

  // Each listing is a <div class="tribute ..."> block containing a name link
  // (href="/obituaries/slug") and a "Mon. DD, YYYY - Mon. DD, YYYY" dates line.
  const blockRe = /<div class="tribute[^"]*"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/g;
  const nameRe = /<a href="(\/obituaries\/[^"]+)" class="inherit">([^<]+)<\/a>/;
  const datesRe = /class="tribute__dates[^"]*">([^<]+)<\/p>/;

  // A 200 whose body no longer matches (redesign, Cloudflare interstitial,
  // WAF stub) used to write items:[] as a confident success — "no deaths this
  // week" — bypassing the staleness ceiling entirely. Zero RAW blocks means
  // the page did not parse; throw so keepOrExpire decides what ships.
  const rawBlocks = [...html.matchAll(blockRe)];
  if (rawBlocks.length === 0) throw new Error("obituary listing markup not found — parse failed, not an empty week");

  return rawBlocks
    .map((m) => {
      const block = m[0];
      const nameMatch = nameRe.exec(block);
      const datesMatch = datesRe.exec(block);
      if (!nameMatch || !datesMatch) return null;
      const [, href, name] = nameMatch;
      const dateRange = datesMatch[1].trim();
      const diedStr = dateRange.split(" - ").pop().replace(/\./g, "");
      const died = new Date(diedStr);
      if (isNaN(died)) return null;
      // strip angle brackets — these go into auto-published Markdown
      return { name: name.replace(/[<>]/g, "").trim(), dateRange: dateRange.replace(/[<>]/g, ""), died, link: new URL(href, BASE).toString() };
    })
    .filter(Boolean)
    .filter((i) => i.died >= cutoff)
    .sort((a, b) => b.died - a.died)
    .map(({ died, ...rest }) => rest);
}

async function main() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - LOOKBACK_DAYS);
  // Entries carry a date but no time, so they parse to local midnight. Without
  // this the cutoff keeps the current time of day and anything dated exactly
  // LOOKBACK_DAYS ago is dropped — a silently one-day-short window.
  cutoff.setHours(0, 0, 0, 0);

  // The local home's list and the Legacy.com notices fail independently. If
  // the home's site is down (it has sat behind a Cloudflare challenge on and
  // off since Sep 2026) but Google News answers, publish the Legacy.com
  // notices rather than drop the whole section, and mark the file partial so
  // the outage stays visible in check-staleness and the run report. Only when
  // both fail does the cache/expiry path below decide what ships.
  let prev = null;
  if (existsSync(OUT)) { try { prev = JSON.parse(await readFile(OUT, "utf8")); } catch { /* ignore */ } }
  let items = [];
  let homeError = null;
  if (INDEX_URL) {
    try { items = await funeralHome(cutoff); } catch (e) { homeError = e; }
  }

  // Other funeral homes (added 2026-11-12): notices that Legacy.com files
  // under Waynesville, Corwin, Harveysburg or Oregonia, found through Google
  // News. Catches residents served by homes in Lebanon, Springboro,
  // Wilmington and beyond, whose own sites are script-rendered or
  // bot-blocked. Best-effort: a failure here never costs the local home's list.
  let others;
  try {
    others = await otherHomes(cutoff, { includeHome: !!homeError });
  } catch (e) {
    if (homeError) throw homeError; // nothing fresh at all: let keepOrExpire decide
    console.error("obituaries: other funeral homes skipped:", e.message);
    others = [];
  }

  const now = new Date().toISOString();
  let extra = { homeLastGood: now };
  if (homeError) {
    // Carry the home's own entries from its last good read while that read is
    // inside the obituaries ceiling and the entries are inside the window.
    // Last good read of the home's list: recorded directly since this change;
    // before it, a fully expired file keeps it in lastGoodUpdated.
    const lastGood = prev?.homeLastGood ?? (prev?.sourceDownSince ? prev.lastGoodUpdated : prev && !prev.homeDown ? prev.updated : null) ?? null;
    const ageDays = lastGood ? (Date.now() - new Date(lastGood).getTime()) / 86400000 : Infinity;
    if (ageDays <= (CEILINGS.obituaries ?? 2)) {
      for (const i of prev?.items ?? []) {
        if (i.postedISO) continue; // a Legacy.com notice, re-read fresh below
        const died = diedFrom(i.dateRange);
        if (died && died >= cutoff) items.push(i);
      }
    }
    // "Down since" = the last good read when we know it, else first failure seen.
    const since = prev?.homeDownSince ?? lastGood ?? now;
    extra = { homeDown: `${HOME.name}: ${homeError.message}`, homeDownSince: since, homeLastGood: lastGood ?? null };
    console.error(
      `OBITUARIES PARTIAL: ${HOME.name} unreadable (${homeError.message}) since ${since.slice(0, 10)}; ` +
        `publishing Legacy.com notices${items.length ? ` plus ${items.length} entr${items.length === 1 ? "y" : "ies"} from its last good read` : ""}. ` +
        `Its own list is NOT being checked. Fix the source.`
    );
  }
  for (const extraItem of others) {
    if (items.some((i) => nameKey(i.name) === nameKey(extraItem.name))) continue;
    items.push(extraItem);
  }

  const towns = TOWNS.length > 1 ? `${TOWNS.slice(0, -1).join(", ")} or ${TOWNS.at(-1)}` : TOWNS[0];
  await write(items, HOME && !homeError
    ? `Obituaries for the past 7 days: ${HOME.name} (${town.name}) by date of death, plus Legacy.com notices from other funeral homes that list ${towns} as the hometown (by date posted). Names reproduced verbatim; each links to the full notice.`
    : HOME
      ? `PARTIAL — ${HOME.name}'s own list could not be read; obituaries for the past 7 days from Legacy.com notices that list ${towns} as the hometown (by date posted), including ${HOME.name}'s notices filed there, plus any entries from its last good read within the staleness ceiling. Names reproduced verbatim; each links to the full notice.`
      : `Obituaries for the past 7 days: Legacy.com notices from funeral homes that list ${towns} as the hometown (by date posted). Names reproduced verbatim; each links to the full notice.`,
    HOME ? extra : {});
  console.log(`obituaries.json: ${items.length} item(s) in the past ${LOOKBACK_DAYS} days`);
}

main().catch(async (e) => {
  console.error("obituaries refresh failed:", e.message);

  const outcome = await keepOrExpire({
    out: OUT,
    label: "obituaries",
    writeEmpty: async (note) => { await write([], note); },
  });

  // If the cache is recent enough to keep, its entries must still satisfy the
  // lookback window this section's wording promises — otherwise an obituary
  // silently ages past "the last 7 days" while still being published.
  if (outcome === "kept") {
    const cached = JSON.parse(await readFile(OUT, "utf8"));
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - LOOKBACK_DAYS);
    cutoff.setHours(0, 0, 0, 0);
    const kept = (cached.items ?? []).filter((i) => {
      const d = i.postedISO ? new Date(i.postedISO) : diedFrom(i.dateRange);
      return d && d >= cutoff;
    });
    if (kept.length !== (cached.items ?? []).length) {
      await write(kept, cached._note ?? "");
      console.error(
        `obituaries: kept ${kept.length} of ${(cached.items ?? []).length} cached item(s) ` +
          `still inside the ${LOOKBACK_DAYS}-day window`
      );
    }
  }
  process.exit(0); // don't fail the workflow
});
