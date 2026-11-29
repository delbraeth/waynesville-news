// What We Do Wednesday (editor, 2026-11-29): each Wednesday the brief
// spotlights one Waynesville News feature from src/data/what-we-do.json.
//
// Pick, for a Wednesday dated `iso` (YYYY-MM-DD, Eastern):
//   1. an entry pinned to this date ("on": ["YYYY-MM-DD"]) wins;
//   2. otherwise, among entries that are in season and not waiting for a
//      future pinned date, the one used least recently, never-used first,
//      in list order.
// The draft script logs each pick in the file's `history`, so the rotation
// carries on from week to week.

const TZ = "America/New_York";

export function isWednesdayET(now) {
  return new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(now) === "Wed";
}

// MM-DD window, inclusive; may wrap the new year (from "11-01" to "01-06").
export function inSeason(item, iso) {
  if (!item.season) return true;
  const md = iso.slice(5);
  const { from, to } = item.season;
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

export function pickFeature(data, iso) {
  const items = data?.items ?? [];
  const history = data?.history ?? [];
  if (!items.length) return null;
  const pinned = items.find((it) => (it.on ?? []).includes(iso));
  if (pinned) return pinned;
  const lastUsed = (id) => history.filter((h) => h.id === id && h.date < iso).map((h) => h.date).sort().pop() ?? "";
  const waitingForPin = (it) => (it.on ?? []).length > 0 && (it.on ?? []).every((d) => d > iso) && !lastUsed(it.id);
  const pool = items.filter((it) => inSeason(it, iso) && !waitingForPin(it));
  if (!pool.length) return null;
  // Stable: never-used ("") sorts first, ties keep list order.
  return pool
    .map((it, i) => ({ it, i, last: lastUsed(it.id) }))
    .sort((a, b) => (a.last === b.last ? a.i - b.i : a.last < b.last ? -1 : 1))[0].it;
}

// The draft's section: a TODO for the writer and an editor note with the facts.
export function featureSection(item, site = "https://waynesville.news") {
  return [
    `<!-- Editor note (stripped before publication): What We Do Wednesday spotlights one Waynesville News feature. This week: ${item.name} (${site}${item.path}). ` +
      `What it is: ${item.what} Today's detail: ${item.detail} ` +
      `Write 2–4 sentences for readers ("Did you know…" is fine): what it is, one concrete, current detail from that data, and the link. Facts only; no invented numbers. ` +
      `Start the section with **${item.name}** in bold. In the audio script, add one paragraph before the sign-off that opens "This week's What We Do Wednesday:", says the same facts and ends with the spoken link, ${item.spoken}. Delete this note when done. -->`,
    `TODO — What We Do Wednesday: ${item.name}. [${item.name}](${item.path})`,
  ].join("\n");
}
