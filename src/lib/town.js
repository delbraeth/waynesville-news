// The current town's settings (src/data/town.json), for pages and site code.
// Scripts use scripts/lib/town.mjs, which reads the same file.
import town from "../data/town.json";

export default town;

// "<town> area" test: a venue or address that names one of the town's places
// or ZIP codes. `extra` adds places that count only in that context.
export function localRegex(extra = []) {
  const words = [...town.localPlaces, ...extra, ...town.localZips];
  return new RegExp(`\\b(${words.join("|")})\\b`, "i");
}
