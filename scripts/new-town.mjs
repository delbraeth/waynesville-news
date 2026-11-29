// Sets up the folders for a new town (one-codebase plan, src/data/towns.json):
//   src/data/towns/<id>/      every town data file, copied from the template
//                             town's with its listings emptied
//   src/content/towns/<id>/   empty briefs/, stories/ and audio/
// and adds the town to src/data/towns.json. The new town's town.json must be
// written by hand (facts checked on each organization's own site); this
// script never overwrites a file that already exists.
//
//   node scripts/new-town.mjs <id> [--from waynesville] [--dry-run]
//
// How a template file is emptied, so nothing of the template town carries
// over: every list becomes [], every "items" map and MM-DD map becomes {}, and every text
// value that is a link, a date or names the template town becomes "" (the
// _note explanations are kept), the latest "item" (meeting, recap) becomes
// null, the weather readings are cleared and audio starts turned off. Numbers, true/false and other settings stay. Read
// the result before using it; some settings still need a person.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--from");
const from = args.includes("--from") ? args[args.indexOf("--from") + 1] : "waynesville";
const dry = args.includes("--dry-run");
if (!id || !/^[a-z][a-z0-9-]*$/.test(id)) {
  console.error("usage: node scripts/new-town.mjs <id> [--from waynesville] [--dry-run]");
  process.exit(2);
}

const ROOT = process.cwd();
const registryPath = join(ROOT, "src/data/towns.json");
const registry = JSON.parse(readFileSync(registryPath, "utf8"));
const template = registry.towns[from];
if (!template) throw new Error(`Unknown template town "${from}"`);
const templateTown = JSON.parse(readFileSync(join(ROOT, template.data, "town.json"), "utf8"));

const entry = { data: `src/data/towns/${id}`, content: `src/content/towns/${id}` };
const skip = new Set(["town.json", "towns.json", ...(registry.countyFiles ?? [])]);

// Words that mark a text value as belonging to the template town.
const marks = [templateTown.name, ...(templateTown.area ?? []), ...(templateTown.localPlaces ?? []),
  templateTown.domain, templateTown.schools?.short, templateTown.schools?.mascot]
  .filter(Boolean).map((s) => s.toLowerCase());
const isTownText = (s) => /^(https?:|mailto:|webcal:)/i.test(s) || /\.(news|org|com|gov)\b/i.test(s)
  || marks.some((m) => s.toLowerCase().includes(m));

const DATE = /^\d{4}-\d{2}-\d{2}/;
function empty(value, key, path = "") {
  if (Array.isArray(value)) return [];
  if (key === "item") return null; // the latest meeting, recap and so on
  if (value && typeof value === "object") {
    if (key === "items") return {};
    const keys = Object.keys(value);
    if (keys.length && keys.every((k) => /^\d\d-\d\d$/.test(k))) return {}; // dated lines (day-bites fixed)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, empty(v, k, `${path}.${k}`)]));
  }
  if (typeof value === "string" && key !== "_note") {
    if (key === "updated") return "";
    if ((DATE.test(value) || /date|month/i.test(key)) && !path.startsWith(".season")) return ""; // the template town's dates
    return isTownText(value) ? "" : value;
  }
  return value;
}

const plan = [];
const files = readdirSync(join(ROOT, template.data)).filter((f) => f.endsWith(".json") && !skip.has(f));
for (const f of files) {
  const out = join(ROOT, entry.data, f);
  if (existsSync(out)) { plan.push(`keep    ${entry.data}/${f} (already there)`); continue; }
  const src = JSON.parse(readFileSync(join(ROOT, template.data, f), "utf8"));
  plan.push(`write   ${entry.data}/${f}`);
  let data;
  if (f === "copy.json") {
    // Page wording names the template town's own places even where it doesn't
    // say the town's name: a new town starts with none and writes its own.
    data = { _note: src._note };
  } else {
    if (f === "audio.json") src.enabled = false; // turned on when the town's audio is ready
    // Readings, not settings: a new town starts with none.
    if (f === "weather.json") for (const k of Object.keys(src)) if (k !== "_note" && !Array.isArray(src[k])) src[k] = null;
    data = empty(src);
  }
  if (!dry) {
    mkdirSync(join(ROOT, entry.data), { recursive: true });
    writeFileSync(out, JSON.stringify(data, null, 2) + "\n");
  }
}
for (const sub of ["briefs", "stories", "audio"]) {
  const dir = join(ROOT, entry.content, sub);
  const keep = join(dir, ".gitkeep");
  if (existsSync(keep)) continue;
  plan.push(`write   ${entry.content}/${sub}/.gitkeep`);
  if (!dry) { mkdirSync(dir, { recursive: true }); writeFileSync(keep, ""); }
}
if (!registry.towns[id]) {
  plan.push(`add     "${id}" to src/data/towns.json`);
  if (!dry) {
    registry.towns[id] = entry;
    writeFileSync(registryPath, JSON.stringify(registry, null, 2) + "\n");
  }
}
if (!existsSync(join(ROOT, entry.data, "town.json"))) plan.push(`TODO    write ${entry.data}/town.json by hand (copy ${template.data}/town.json and check every fact)`);

console.log(`new-town ${id} (template ${from})${dry ? " — dry run, nothing written" : ""}`);
for (const line of plan) console.log(`  ${line}`);
