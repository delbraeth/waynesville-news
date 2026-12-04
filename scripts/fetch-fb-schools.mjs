// Pull recent Facebook posts via an RSS bridge (rss.app), since Facebook itself
// is robots-blocked and cannot be fetched directly. One data file per page:
// Wayne Local Schools -> src/data/fb-schools.json, Caesar Creek State Park ->
// src/data/fb-caesar-creek.json, Friends of Warren County Park District ->
// src/data/fb-wcpd-friends.json, Warren County Park District -> src/data/fb-wcpd.json,
// Wayne Township (trustees, fire/EMS, roads,
// zoning) -> src/data/fb-township.json. Published as a short quoted post title + link
// + a plain-text excerpt; the page's own words, linked back to the post. Never
// invents anything.
//
// Fail-safe, per feed: on any fetch/parse error, or zero usable items, that
// feed's previous data file is kept (the bridge is unofficial and may
// rate-limit or break); one feed failing never affects the other, and it must
// never fail the workflow.
import { writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { keepOrExpire } from "./lib/stale-cache.mjs";
import { dedupePosts } from "./lib/fb-dedupe.mjs";
import town, { dataFile } from "./lib/town.mjs";

// Each town lists the feeds it has (town.json → facebookFeeds: label → rss.app
// URL); a feed below that the town doesn't list is skipped.
const FEED_URLS = town.facebookFeeds ?? {};
const SCHOOLS = town.schools.district;
const ATHLETICS = town.schools.athletics.name;
const TOWNSHIP = town.government.township.name;

// Students named in a school district's own posts (editor, 2026-11-30): the
// district chose to name them, so the quoted post excerpts may carry those
// names. This covers the district's words quoted verbatim in these lists
// only; prose we write ourselves still names no private individuals or
// children (CLAUDE.md).
// Public RSS-bridge feeds. Not secrets — unauthenticated feed URLs. To change
// a source, regenerate its feed and swap the URL. `label` is also the
// stale-cache ceiling key (scripts/lib/stale-cache.mjs).
const FEEDS = [
  {
    label: "fb-schools", // facebook.com/waynelocalschools
    url: FEED_URLS["fb-schools"],
    out: dataFile("fb-schools.json"),
    what: "recent district posts",
    note: `Recent ${SCHOOLS} Facebook posts via rss.app bridge. Title + link + short excerpt; the district's own words. Fail-safe: kept from last run if the bridge is down.`,
  },
  {
    label: "fb-caesar-creek", // facebook.com/CaesarCreekStatePark
    url: FEED_URLS["fb-caesar-creek"],
    out: dataFile("fb-caesar-creek.json"),
    what: "recent Caesar Creek State Park posts",
    note: "Recent Caesar Creek State Park Facebook posts via rss.app bridge. Title + link + short excerpt; the park's own words. Fail-safe: kept from last run if the bridge is down.",
  },
  {
    // Warren County Sheriff on X (added 2026-11-12, per the editor). The
    // Sheriff's website has no press-release page. BACKGROUND ONLY: the
    // draft hands these to the writer in a stripped editor note; they are
    // never auto-listed, because posts can name people who were arrested.
    label: "x-sheriff", // x.com/WCSO_Ohio
    url: FEED_URLS["x-sheriff"],
    out: dataFile("sheriff.json"),
    what: "recent Warren County Sheriff posts",
    note: "Recent Warren County Sheriff's Office posts on X (@WCSO_Ohio) via rss.app bridge. Background for the writer only; never auto-listed in the brief. Fail-safe: kept from last run if the bridge is down.",
  },
  {
    // Spartans Athletics (added 2026-11-12, per the editor): game recaps and
    // schedules for every sport, including swimming dual meets that no
    // other source covers.
    label: "fb-athletics", // facebook.com/waynesvilleAth
    url: FEED_URLS["fb-athletics"],
    out: dataFile("fb-athletics.json"),
    what: `recent ${ATHLETICS} posts`,
    note: `Recent ${ATHLETICS} Facebook posts via rss.app bridge. Title + link + short excerpt; the athletic department's own words. Fail-safe: kept from last run if the bridge is down.`,
  },
  {
    // The Park District's own Facebook page (added 2026-11-12, per the
    // editor). Its events page still sits behind a bot challenge; this feed
    // is the official stand-in and takes priority over the Friends group.
    label: "fb-wcpd", // facebook.com/WarrenCountyParkDistrict
    url: FEED_URLS["fb-wcpd"],
    out: dataFile("fb-wcpd.json"),
    what: "recent Warren County Park District posts",
    note: "Recent Warren County Park District Facebook posts via rss.app bridge. Title + link + short excerpt; the Park District's own words. Fail-safe: kept from last run if the bridge is down.",
  },
  {
    // The Park District's own events page (Constant Contact) sits behind a
    // Cloudflare bot challenge, so its volunteer Friends group's page is the
    // reachable stand-in. It is NOT the Park District itself — attribute it so.
    label: "fb-wcpd-friends", // facebook.com/FriendsWCPD
    url: FEED_URLS["fb-wcpd-friends"],
    out: dataFile("fb-wcpd-friends.json"),
    what: "recent Friends of Warren County Park District posts",
    note: "Recent Friends of Warren County Park District Facebook posts via rss.app bridge. Title + link + short excerpt; the group's own words. Fail-safe: kept from last run if the bridge is down.",
  },
  {
    // The township page carries Wayne Township Fire Department news (burn
    // rules, safety notices, events) along with roads, zoning and trustees —
    // the fire department has no feed of its own.
    label: "fb-township", // facebook.com/waynetownshipus
    url: FEED_URLS["fb-township"],
    out: dataFile("fb-township.json"),
    what: `recent ${TOWNSHIP} posts`,
    note: `Recent ${TOWNSHIP} (Warren Co.) Facebook posts via rss.app bridge. Title + link + short excerpt; the township's own words. Fail-safe: kept from last run if the bridge is down.`,
  },
  {
    // The city government's own page (Lebanon, added 2026-11-30, per the
    // editor): city news, closings, events, and most police news, since the
    // police department's own release page is stale.
    label: "fb-city", // facebook.com/LebanonOH
    url: FEED_URLS["fb-city"],
    out: dataFile("fb-city.json"),
    what: `recent ${town.government.city?.name ?? "city"} posts`,
    note: `Recent ${town.government.city?.name ?? "city government"} Facebook posts via rss.app bridge. Title + link + short excerpt; the city's own words. Fail-safe: kept from last run if the bridge is down.`,
  },
  {
    // The town's public library page (Lebanon, added 2026-11-30, per the
    // editor): library news, closings and programs, alongside the library's
    // own program calendar.
    label: "fb-library", // facebook.com/LebanonPublicLibrary
    url: FEED_URLS["fb-library"],
    out: dataFile("fb-library.json"),
    what: `recent ${town.draft?.libraryName ?? "library"} posts`,
    note: `Recent ${town.draft?.libraryName ?? "public library"} Facebook posts via rss.app bridge. Title + link + short excerpt; the library's own words. Fail-safe: kept from last run if the bridge is down.`,
  },
  {
    // The town's chamber of commerce page (Lebanon, added 2026-11-30, per the
    // editor): chamber and member-business events, openings and ribbon
    // cuttings. Around town material.
    label: "fb-chamber", // facebook.com/lebanonchamber
    url: FEED_URLS["fb-chamber"],
    out: dataFile("fb-chamber.json"),
    what: `recent ${town.chamber?.name ?? "chamber"} posts`,
    note: `Recent ${town.chamber?.name ?? "chamber of commerce"} Facebook posts via rss.app bridge. Title + link + short excerpt; the chamber's own words. Fail-safe: kept from last run if the bridge is down.`,
  },
  {
    // The school athletics website's news (Lebanon, added 2026-11-30, per the
    // editor): lebanonwarriors.com through rss.app, since the site blocks our
    // reader. It is the website, not Facebook, so it gets its own file.
    // Season team pages ("2026-27 7th Grade Girls Basketball (Maroon)") are
    // dropped: they're rosters, not news.
    label: "web-athletics",
    url: FEED_URLS["web-athletics"],
    out: dataFile("athletics-news.json"),
    what: `recent ${ATHLETICS} website stories`,
    drop: /^\d{4}-\d{2}\s/,
    note: `Recent ${ATHLETICS} website stories via rss.app bridge. Title + link + short excerpt; the athletic department's own words. Fail-safe: kept from last run if the bridge is down.`,
  },
  {
    // Imagine Lebanon, a Facebook group of local citizens discussing ideas
    // for the city (Lebanon, added 2026-12-04, per the editor). BACKGROUND
    // ONLY, like x-sheriff: posts are written by private residents, so they
    // are never auto-listed. The draft hands them to the writer in a stripped
    // editor note as story leads; facts come from the main source (city, county,
    // organizer) whenever one exists, and anything used directly from a post
    // is attributed to the group and linked (editor, 2026-12-04). No author names are kept.
    label: "fb-imagine", // facebook.com/groups/imaginelebanon
    url: FEED_URLS["fb-imagine"],
    out: dataFile("fb-imagine.json"),
    what: "recent Imagine Lebanon group posts",
    note: "Recent posts from the Imagine Lebanon citizens' Facebook group via rss.app bridge. Background for the writer only (story leads to verify); never auto-listed. Anything used directly is attributed to the group and linked; members, private residents, are never named. Fail-safe: kept from last run if the bridge is down.",
  },
];
const LOOKBACK_DAYS = 10;
const LIMIT = 8;

// Decode entities, strip HTML tags AND stray angle brackets. These strings are
// interpolated into brief Markdown and auto-published with no human review — a
// Facebook post containing markup must never ship as live HTML.
const clean = (s) =>
  s.replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const write = (feed, items, note = feed.note) =>
  writeFile(feed.out, JSON.stringify({
    _note: note,
    updated: new Date().toISOString(),
    items,
  }, null, 2) + "\n");

async function refresh(feed) {
  const res = await fetch(feed.url, { headers: { "User-Agent": `${town.name}DailyBrief/1.0 (${town.domain})` }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();

  const cutoff = Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
  const pickFrom = (block) => (tag) => {
    const r = new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`, "s").exec(block);
    return r ? clean(r[1]) : "";
  };

  const posts = [...xml.matchAll(/<item>(.*?)<\/item>/gs)].map((m) => {
    const pick = pickFrom(m[1]);
    let title = pick("title");
    let excerpt = pick("description");
    // rss.app often repeats the post's opening line as the title; if the excerpt
    // starts with the (de-ellipsised) title, drop the duplication.
    const t = title.replace(/[.…]+$/, "").trim();
    if (t && excerpt.toLowerCase().startsWith(t.toLowerCase())) {
      // rss.app truncates the title MID-WORD ("…welcomed special guest music..."),
      // so slicing the excerpt by the title's length resumed mid-word too
      // ("ians from Mrs. Weiland's class") and the two published as
      // "special guest music... ians from". Back the cut up to the last word
      // boundary inside the title so both sides keep whole words.
      let cut = t.length;
      if (/\w/.test(excerpt.charAt(cut) || "") && /\w/.test(t.slice(-1))) {
        const back = t.lastIndexOf(" ");
        if (back > 0) cut = back;
      }
      title = t.slice(0, cut).trim() + "…";
      excerpt = excerpt.slice(cut).replace(/^[\s.…-]+/, "");
    }
    // Trim boilerplate some bridges append.
    excerpt = excerpt.replace(/\bThe post .*? appeared first on .*$/i, "").trim();
    if (excerpt.length > 300) excerpt = excerpt.slice(0, 297).replace(/\s+\S*$/, "") + "…";
    if (title.length > 140) title = title.slice(0, 137).replace(/\s+\S*$/, "") + "…";
    return { title, link: pick("link"), date: pick("pubDate"), excerpt };
  })
    .filter((i) => i.title && i.link)
    .filter((i) => !feed.drop || !feed.drop.test(i.title))
    // Photo-only posts arrive titled "<Page name> Posted" with no text.
    .filter((i) => i.excerpt || !/\bPosted$/.test(i.title))
    .filter((i) => {
      const t = Date.parse(i.date);
      return !isNaN(t) && t >= cutoff; // drop undated or stale posts
    })
    .map((i) => ({
      title: i.title,
      link: i.link.replace("://m.facebook.com", "://www.facebook.com"),
      date: i.date,
      dateLabel: new Date(i.date).toLocaleDateString("en-US", {
        weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York",
      }),
      excerpt: i.excerpt,
    }));
  // Dedupe before trimming, so repeats don't eat slots meant for other posts.
  const items = dedupePosts(posts).slice(0, LIMIT);

  // An empty feed may mean the bridge broke, so fall back to the cache. But a
  // feed that loaded with posts, none usable (all photo-only or older than the
  // window), is a quiet page, not a broken source: record it as fresh and empty.
  if (items.length === 0) {
    if (!/<item>/.test(xml)) throw new Error("no items in feed");
    await write(feed, []);
    console.log(`${feed.label}.json: 0 ${feed.what} (feed OK; no text posts in the last ${LOOKBACK_DAYS} days)`);
    return;
  }

  await write(feed, items);
  console.log(`${feed.label}.json: ${items.length} ${feed.what}`);
}

for (const feed of FEEDS.filter((f) => f.url)) {
  try {
    await refresh(feed);
  } catch (e) {
    console.error(`${feed.label} refresh failed:`, e.message);
    // Bounded fallback — see scripts/lib/stale-cache.mjs for why.
    try {
      await keepOrExpire({
        out: feed.out,
        label: feed.label,
        writeEmpty: async (note) => { await write(feed, [], note); },
      });
    } catch (e2) {
      console.error(`${feed.label} fallback failed:`, e2.message);
    }
  }
}
process.exit(0); // don't fail the workflow
