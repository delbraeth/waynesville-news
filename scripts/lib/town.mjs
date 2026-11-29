// The current town's settings (src/data/town.json), for Node scripts. The site
// itself imports the same file through src/lib/town.js.
import { readFileSync } from "node:fs";

const town = JSON.parse(readFileSync(new URL("../../src/data/town.json", import.meta.url), "utf8"));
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
