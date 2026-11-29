// The current town's settings (src/data/town.json), for pages and site code.
// Scripts use scripts/lib/town.mjs, which reads the same file.
import town from "../data/town.json" with { type: "json" };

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
