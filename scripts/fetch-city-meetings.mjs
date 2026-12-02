// City council agendas, packets and minutes from the city's "Agendas &
// Minutes" page (town.json → government.city.meetingsUrl; City of Lebanon).
// The city's site was rebuilt on Nov. 30, 2026 (Revize, Bootstrap layout):
// each meeting is an "agendalist" block with <time datetime="YYYY-MM-DD">, a
// meeting type in <p class="h5"> ("Regular Meeting", "Work Session Meeting"),
// and its documents as <span class="open-pdf" data-src="Documents/...pdf">
// labeled Agenda, Packet, Minutes. The label names the document (file names
// are not trusted; some are misdated) and the date comes from the block.
// Document paths are relative to the site root. Regular meetings and work
// sessions are both kept. Writes city-meetings.json:
// { items: [{ dateISO, dateLabel, kind, docs: [{ label, link }] }] }, newest
// first, last 120 days. Fail-safe: on error the previous file is kept for a
// while (stale-cache.mjs).
import { writeFile } from "node:fs/promises";
import { keepOrExpire } from "./lib/stale-cache.mjs";
import town, { dataFile } from "./lib/town.mjs";

const OUT = dataFile("city-meetings.json");
const CITY = town.government.city;
const URL_PAGE = CITY.meetingsUrl;
const UA = { "User-Agent": `${town.name}DailyBrief/1.0 (${town.domain})` };
const LOOKBACK_DAYS = 120;
const DOC_LABELS = /^(agenda|packet|minutes|amended agenda|revised agenda|addendum|audio recording)$/i;

const text = (s) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[<>]/g, "").replace(/\s+/g, " ").trim();

const write = (items, note) =>
  writeFile(OUT, JSON.stringify({ _note: note, updated: new Date().toISOString(), source: URL_PAGE, items }, null, 2) + "\n");

async function main() {
  if (!URL_PAGE) throw new Error(`no government.city.meetingsUrl in ${town.name}'s town.json`);
  const res = await fetch(URL_PAGE, { headers: UA, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();

  const blocks = html.split(/<div class="agendalist-date(?=[\s"])/).slice(1);
  // The page always lists past meetings; zero blocks means the markup changed.
  if (blocks.length === 0) throw new Error("agenda list not found — parse failed, not an empty year");

  const origin = new URL(URL_PAGE).origin + "/";
  const cutoff = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10);
  const items = blocks
    .map((blk) => {
      const dateISO = (/<time[^>]*datetime="(\d{4}-\d{2}-\d{2})/.exec(blk) || [])[1];
      if (!dateISO) return null;
      const rawKind = text((/<p class="h5[^"]*">([\s\S]*?)<\/p>/.exec(blk) || [])[1]);
      const kind = /work session/i.test(rawKind) ? "Work Session" : (/regular/i.test(rawKind) || !rawKind ? "Council Meeting" : rawKind);
      const seen = new Set();
      const docs = [...blk.matchAll(/data-src="([^"]+)"[\s\S]*?<\/i>\s*([^<]+?)\s*<i/g)]
        .map(([, src, label]) => ({
          label: text(label),
          link: new URL(text(src).replace(/\?t=\d+$/, ""), origin).toString().replace(/\(/g, "%28").replace(/\)/g, "%29"),
        }))
        .filter((d) => DOC_LABELS.test(d.label) && !seen.has(d.link) && seen.add(d.link));
      const dateLabel = new Date(`${dateISO}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
      return { dateISO, dateLabel, kind, docs };
    })
    .filter(Boolean)
    .filter((m) => m.dateISO >= cutoff && m.docs.length)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO));

  await write(items, `${CITY.council} agendas, packets and minutes posted on the ${CITY.name} site (${URL_PAGE}), meetings in the past ${LOOKBACK_DAYS} days. Document labels and meeting dates as the city lists them.`);
  console.log(`city-meetings.json: ${items.length} meeting(s); latest ${items[0]?.dateLabel ?? "none"} (${items[0]?.docs.map((d) => d.label).join(", ") ?? ""})`);
}

main().catch(async (e) => {
  console.error("city meetings refresh failed:", e.message);
  await keepOrExpire({ out: OUT, label: "city-meetings", writeEmpty: async (note) => { await write([], note); } });
  process.exit(0);
});
