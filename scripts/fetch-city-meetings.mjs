// City council agendas, packets and minutes from a Revize city site's
// "Agendas & Minutes" year page (town.json → government.city.meetingsUrl;
// City of Lebanon). Each table row is one meeting: a "11/24/26 Council
// Meeting" cell, then links labeled Agenda, Packet, Minutes. The link TEXT
// names the document; file names are not trusted (some are misdated), and the
// meeting date comes from the row, not the file. Writes city-meetings.json:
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
const DOC_LABELS = /^(agenda|packet|minutes|amended agenda|revised agenda|addendum)$/i;

const text = (s) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[<>]/g, "").replace(/\s+/g, " ").trim();

const write = (items, note) =>
  writeFile(OUT, JSON.stringify({ _note: note, updated: new Date().toISOString(), source: URL_PAGE, items }, null, 2) + "\n");

async function main() {
  if (!URL_PAGE) throw new Error(`no government.city.meetingsUrl in ${town.name}'s town.json`);
  const res = await fetch(URL_PAGE, { headers: UA, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();

  const rows = [...html.matchAll(/<tr>\s*<td[^>]*>\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+([^<]*?)\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/g)];
  // The year page always lists past meetings; zero rows means the markup changed.
  if (rows.length === 0) throw new Error("council meeting table not found — parse failed, not an empty year");

  const cutoff = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10);
  const items = rows
    .map(([, mm, dd, yy, kind, cell]) => {
      const year = yy.length === 2 ? `20${yy}` : yy;
      const dateISO = `${year}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
      const docs = [...cell.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
        .map(([, href, label]) => ({ label: text(label), link: new URL(href.replace(/\?t=\d+$/, ""), URL_PAGE).toString().replace(/\(/g, "%28").replace(/\)/g, "%29") }))
        .filter((d) => DOC_LABELS.test(d.label));
      const dateLabel = new Date(`${dateISO}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
      return { dateISO, dateLabel, kind: text(kind) || "Council Meeting", docs };
    })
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
