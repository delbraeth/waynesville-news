// The current town's settings and folders, shared by the site and the scripts
// (scripts/lib/town.mjs re-exports this). The town comes from the TOWN
// environment variable, defaulting to the registry's default
// (src/data/towns.json); its settings are <data folder>/town.json.
//
// Paths are resolved from the working directory, which is the repository root
// for `npm run …`, the Astro build and the GitHub Actions.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const registry = JSON.parse(readFileSync(join(ROOT, "src/data/towns.json"), "utf8"));

export const TOWN_ID = process.env.TOWN || registry.default;
const entry = registry.towns[TOWN_ID];
if (!entry) throw new Error(`Unknown TOWN "${TOWN_ID}": add it to src/data/towns.json`);

// Folders, as given in the registry (relative to the repo root) and absolute.
export const DATA_REL = entry.data;
export const CONTENT_REL = entry.content;
export const COUNTY_REL = registry.countyData;
export const DATA_DIR = resolve(ROOT, DATA_REL);
export const CONTENT_DIR = resolve(ROOT, CONTENT_REL);
export const COUNTY_DIR = resolve(ROOT, COUNTY_REL);

// A data file for this town, or a county-wide one shared by every town.
export const dataPath = (file) => join(DATA_DIR, file);
export const countyPath = (file) => join(COUNTY_DIR, file);

// A data file by name: county-wide files (towns.json → countyFiles) live in
// the county folder, everything else in the town's. As a path or a file: URL.
export const COUNTY_FILES = new Set(registry.countyFiles ?? []);
export const dataFilePath = (file) => (COUNTY_FILES.has(file) ? countyPath(file) : dataPath(file));
export const dataFile = (file) => pathToFileURL(dataFilePath(file));

// The town's content: "briefs/2026-11-28.md", "stories/", "audio/<date>.txt".
export const contentFilePath = (rel) => join(CONTENT_DIR, rel);
export const contentFile = (rel) => pathToFileURL(contentFilePath(rel));

const town = JSON.parse(readFileSync(dataPath("town.json"), "utf8"));
export default town;

// Per-town page wording that names the town's own places (copy.json in the
// town's data folder; see its _note). Empty for a town that has none yet.
export const copy = existsSync(dataPath("copy.json")) ? JSON.parse(readFileSync(dataPath("copy.json"), "utf8")) : {};

// "<town> area" test: a venue or address that names one of the town's places
// or ZIP codes. `extra` adds places that count only in that context.
export function localRegex(extra = []) {
  const words = [...town.localPlaces, ...extra, ...town.localZips];
  return new RegExp(`\\b(${words.join("|")})\\b`, "i");
}

// The covered places as prose: "Waynesville, Corwin and Wayne Township".
export function areaList(conj = "and") {
  const a = town.area;
  return a.length < 3 ? a.join(` ${conj} `) : `${a.slice(0, -1).join(", ")} ${conj} ${a[a.length - 1]}`;
}
