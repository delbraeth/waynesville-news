// Report how fresh every data source is, so an outage is visible the day it
// starts rather than weeks later.
//
// The staleness ceilings in scripts/lib/stale-cache.mjs stop stale data from
// being *published*, but silence is still silence: a section quietly vanishing
// from the brief looks much like a slow news day. This prints the age of every
// source against its ceiling so the daily run surfaces it.
//
// Always exits 0 — a dead source must never block publishing the brief.
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { CEILINGS } from "./lib/stale-cache.mjs";
import town, { DATA_DIR, COUNTY_DIR, COUNTY_FILES } from "./lib/town.mjs";

// The current town's data folder (TOWN=<id>), plus the county-wide files,
// which live in the county folder for every town.
const DATA = pathToFileURL(DATA_DIR + "/");
const COUNTY = pathToFileURL(COUNTY_DIR + "/");
const own = (await readdir(DATA)).filter((f) => f.endsWith(".json") && !COUNTY_FILES.has(f));
const files = [...new Set([...own, ...COUNTY_FILES])].sort();
const dirOf = (f) => (COUNTY_FILES.has(f) ? COUNTY : DATA);
// The town's daily refresh list (town.json → sources), for telling an unused
// file from a broken source.
const TOWN_SOURCES = new Set([...(town.sources?.county ?? []), ...(town.sources?.town ?? [])]);
const rows = [];

for (const f of files) {
  const label = f.replace(/\.json$/, "");
  const ceiling = CEILINGS[label];
  let d;
  try {
    d = JSON.parse(await readFile(new URL(f, dirOf(f)), "utf8"));
  } catch {
    rows.push({ label, age: null, ceiling, state: "UNREADABLE", count: "-" });
    continue;
  }
  const count = Array.isArray(d?.items) ? d.items.length
    : Array.isArray(d?.results) ? `${d.results.length}+${d.upcoming?.length ?? 0}`
    : Array.isArray(d?.issues) ? d.issues.length
    : d?.item ? 1 : "-";
  // lastGoodUpdated survives the expiry rewrite; `updated` does not.
  const u = d?.lastGoodUpdated ? new Date(d.lastGoodUpdated) : d?.updated ? new Date(d.updated) : null;
  if (!u || isNaN(u)) {
    // An empty, never-refreshed file for a source this town doesn't run (a
    // Waynesville-only source in Lebanon's folder) is unused, not an outage.
    const unused = ceiling && (count === 0 || count === "-") && !TOWN_SOURCES.has(label);
    rows.push({ label, age: null, ceiling, state: unused ? "not used" : ceiling ? "NO TIMESTAMP" : "static", count });
    continue;
  }
  const age = (Date.now() - u.getTime()) / 86400000;
  let state = "ok";
  if (ceiling != null) {
    if (d?.sourceDownSince || age > ceiling) state = "EXPIRED";
    else if (age > ceiling * 0.7) state = "aging";
    // A ceiling-bearing source that parsed fine but produced nothing is not
    // self-evidently healthy — it looks identical to a silently broken scrape.
    else if (count === 0) state = "empty?";
    // A fetcher that read some of its sources but not all (obituaries: the
    // funeral home down, Legacy.com notices still read) is fresh but incomplete.
    if (state === "ok" || state === "empty?") { if (d?.homeDown) state = "PARTIAL"; }
  }
  rows.push({ label, age, ceiling, state, count, partial: d?.homeDown ? `${d.homeDown}${d.homeDownSince ? `, since ${String(d.homeDownSince).slice(0, 10)}` : ""}` : null });
}

const pad = (s, n) => String(s).padEnd(n);
console.log(`${pad("source", 22)}${pad("age", 9)}${pad("ceiling", 9)}${pad("items", 8)}state`);
for (const r of rows) {
  console.log(
    pad(r.label, 22) +
      pad(r.age == null ? "-" : `${r.age.toFixed(1)}d`, 9) +
      pad(r.ceiling == null ? "-" : `${r.ceiling}d`, 9) +
      pad(r.count, 8) +
      r.state
  );
}

const bad = rows.filter((r) => ["EXPIRED", "UNREADABLE", "NO TIMESTAMP"].includes(r.state));
const aging = rows.filter((r) => r.state === "aging");
console.log("");
if (bad.length) {
  console.log(`ATTENTION: ${bad.length} source(s) past their ceiling or unreadable — ` +
    `${bad.map((r) => r.label).join(", ")}. Those sections are being omitted from the brief.`);
}
const partial = rows.filter((r) => r.state === "PARTIAL");
if (partial.length) {
  console.log(`PARTIAL: ${partial.map((r) => `${r.label} (${r.partial})`).join("; ")}. ` +
    `Published from the sources that answered; the rest are NOT being checked.`);
}
if (aging.length) {
  console.log(`Watch: ${aging.map((r) => `${r.label} (${r.age.toFixed(1)}d)`).join(", ")} approaching the ceiling.`);
}
if (!bad.length && !aging.length && !partial.length) console.log("All sources fresh.");
