// Official notices from the town's city or village and its township: water
// main breaks, flushing, public hearings, road closures, hiring. The sources
// are per town (town.json → notices: [{ key, kind, issuer, url, site }]):
//
// - kind "villageCms": the Village of Waynesville's news page
//   (proprietary CMS, no RSS — the listing HTML is parsed; newest first).
// - kind "revize": a Revize city news list (City of Lebanon, newslist.php).
// - kind "wordpress": a township's WordPress REST API (Wayne Township,
//   Turtlecreek Township).
//
// Both post only a few times a month, so the window is generous. Titles and
// synopses are the issuing government's own words, reproduced verbatim
// (entities decoded, tags stripped, trimmed to length) — never paraphrased.
import { writeFile } from "node:fs/promises";
import { keepOrExpire } from "./lib/stale-cache.mjs";
import town, { dataFile } from "./lib/town.mjs";

const OUT = dataFile("notices.json");
const UA = { "User-Agent": `${town.name}DailyBrief/1.0 (${town.domain})` };
const SOURCES = town.notices ?? [];
const LOOKBACK_DAYS = 14;

const decode = (s) =>
  String(s ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;| /g, " ").replace(/&hellip;|&#8230;/g, "…")
    .replace(/&#8211;|&ndash;/g, "–").replace(/&#8212;|&mdash;/g, "—")
    .replace(/&#8217;|&#8216;|&rsquo;|&lsquo;|&#0?39;|&apos;/g, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;|&quot;/g, '"')
    .replace(/&amp;/g, "&").replace(/&lt;|&gt;|[<>]/g, "")
    .replace(/\s*\[…\]\s*$/, "…")
    .replace(/\s+/g, " ").trim();
const clip = (s, n = 400) => (s.length > n ? s.slice(0, s.lastIndexOf(" ", n)) + "…" : s);
// Strip tracking params so links are stable across runs.
const cleanLink = (u) => { try { const x = new URL(u); [...x.searchParams.keys()].filter((k) => k.startsWith("utm_")).forEach((k) => x.searchParams.delete(k)); return x.toString(); } catch { return u; } };

const todayET = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const cutoff = new Date(Date.parse(`${todayET}T12:00:00Z`) - LOOKBACK_DAYS * 86400000).toISOString().slice(0, 10);

async function getText(url) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };

async function villageCms(src) {
  const html = await getText(src.url);
  const re = /class="anchBlogTitle" href="([^"]+)">([^<]+)<\/a>[\s\S]*?divBlogDateDetail-date">([^<]+)<[\s\S]*?blog-synopsis[^>]*>([\s\S]*?)<\/div>/g;
  const rows = [...html.matchAll(re)];
  // The page always lists past posts; zero rows means the markup changed.
  if (rows.length === 0) throw new Error("village news markup not found — parse failed, not a quiet month");
  return rows
    .map(([, href, title, dateText, synopsis]) => {
      const m = dateText.trim().toUpperCase().match(/^([A-Z]{3})[A-Z]*\.?\s+(\d{1,2}),\s*(\d{4})$/);
      const dateISO = m && MONTHS[m[1]] ? `${m[3]}-${String(MONTHS[m[1]]).padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
      return { source: src.key, issuer: src.issuer, title: decode(title), dateISO, summary: clip(decode(synopsis)), link: cleanLink(href) };
    })
    .filter((i) => i.dateISO && i.dateISO >= cutoff);
}

// Revize city sites (lebanonohio.gov): each item is a <div class="news">
// with an h3 title, a "Mon D, YYYY" date, an optional caption and a link.
async function revize(src) {
  const html = await getText(src.url);
  const re = /<h3 class="news-title">([\s\S]*?)<\/h3>\s*<div class="news-date">([^<]*)<\/div>\s*<span class="news-list-item-caption">([\s\S]*?)<\/span>[\s\S]*?<a href="([^"]+)"/g;
  const rows = [...html.matchAll(re)];
  if (rows.length === 0) throw new Error(`${src.issuer} news markup not found — parse failed, not a quiet month`);
  return rows
    .map(([, title, dateText, caption, href]) => {
      const m = dateText.trim().toUpperCase().match(/^([A-Z]{3})[A-Z]*\.?\s+(\d{1,2}),\s*(\d{4})$/);
      const dateISO = m && MONTHS[m[1]] ? `${m[3]}-${String(MONTHS[m[1]]).padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
      return { source: src.key, issuer: src.issuer, title: decode(title), dateISO, summary: clip(decode(caption)), link: cleanLink(new URL(href, src.url).toString()) };
    })
    .filter((i) => i.dateISO && i.dateISO >= cutoff);
}

// Revize "zbuilder" city sites (lebanonohio.gov since its Nov. 30, 2026
// rebuild): the news page fills in from a JSON feed,
// _includes_/published/news_list.json, keyed by id: { date: "Oct 30, 2026",
// title, brief, link: "/articles/...php", options.category_name }. Items the
// city files under "Archive" are skipped.
async function revizeJson(src) {
  const data = JSON.parse(await getText(src.url));
  const rows = Array.isArray(data) ? data : Object.values(data ?? {});
  if (rows.length === 0) throw new Error(`${src.issuer} news feed was empty — parse failed, not a quiet month`);
  return rows
    .filter((r) => !(r.options?.category_name ?? []).some((c) => /archive/i.test(c)))
    .map((r) => {
      const m = String(r.date ?? "").trim().toUpperCase().match(/^([A-Z]{3})[A-Z]*\.?\s+(\d{1,2}),\s*(\d{4})$/);
      const dateISO = m && MONTHS[m[1]] ? `${m[3]}-${String(MONTHS[m[1]]).padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
      return { source: src.key, issuer: src.issuer, title: decode(r.title), dateISO, summary: clip(decode(r.brief)), link: cleanLink(new URL(r.link ?? "", src.site ?? src.url).toString()) };
    })
    .filter((i) => i.title && i.dateISO && i.dateISO >= cutoff);
}

async function wordpress(src) {
  const posts = JSON.parse(await getText(src.url));
  if (!Array.isArray(posts)) throw new Error("township posts response was not a list");
  return posts
    .map((p) => ({
      source: src.key,
      issuer: src.issuer,
      title: decode(p.title?.rendered),
      dateISO: String(p.date ?? "").slice(0, 10),
      summary: clip(decode(p.excerpt?.rendered)),
      link: cleanLink(p.link),
    }))
    .filter((i) => i.dateISO >= cutoff);
}

const write = (data, note) =>
  writeFile(OUT, JSON.stringify({ _note: note, updated: new Date().toISOString(), ...data }, null, 2) + "\n");

const READERS = { villageCms, revize, revizeJson, wordpress };

async function main() {
  if (!SOURCES.length) throw new Error(`no notices sources in ${town.name}'s town.json`);
  const results = await Promise.allSettled(SOURCES.map((src) => READERS[src.kind](src)));
  results.forEach((r, i) => { if (r.status === "rejected") console.error(`notices: ${SOURCES[i].key} failed:`, r.reason.message); });
  if (results.every((r) => r.status === "rejected")) throw new Error("every notice source failed");

  const items = results.flatMap((r) => r.value ?? []).sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  const issuers = SOURCES.map((s) => s.issuer);
  await write(
    { items, sources: Object.fromEntries(SOURCES.map((s, i) => [s.key, results[i].status === "fulfilled" ? (s.site ?? s.url) : "FAILED"])) },
    `${issuers.slice(0, -1).join(", ")}${issuers.length > 1 ? " and " : ""}${issuers.at(-1)} notices posted in the past ${LOOKBACK_DAYS} days. Titles and synopses verbatim from each government's own site.`,
  );
  console.log(`notices.json: ${SOURCES.map((s, i) => `${results[i].value?.length ?? "failed"} ${s.key}`).join(", ")} notice(s) in the past ${LOOKBACK_DAYS} days`);
}

main().catch(async (e) => {
  console.error("notices refresh failed:", e.message);
  await keepOrExpire({ out: OUT, label: "notices", writeEmpty: async (note) => { await write({ items: [] }, note); } });
  process.exit(0); // don't fail the workflow
});
