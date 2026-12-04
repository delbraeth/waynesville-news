// iPhone and iPad home-screen icon (Safari ignores SVG favicons): this town's initial on the
// site's red, pre-rendered to src/icons/<town id>-180.png (same design as
// favicon.svg.js). To redraw, re-render both towns' PNGs with sharp.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TOWN_ID } from "../lib/town.js";

export function GET() {
  const png = readFileSync(join(process.cwd(), `src/icons/${TOWN_ID}-180.png`));
  return new Response(png, { headers: { "Content-Type": "image/png" } });
}
