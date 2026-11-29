// The current town's settings and folders, shared by the site and the scripts
// (scripts/lib/town.mjs re-exports this). The town comes from the TOWN
// environment variable, defaulting to the registry's default
// (src/data/towns.json); its settings are <data folder>/town.json.
//
// Paths are resolved from the working directory, which is the repository root
// for `npm run …`, the Astro build and the GitHub Actions.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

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

const town = JSON.parse(readFileSync(dataPath("town.json"), "utf8"));
export default town;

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
