// Each town's own share card and podcast artwork, kept in its data folder
// (<data>/brand/og.png, <data>/brand/podcast-cover.jpg) and served at the
// same root URLs on every town's site (/og.png, /podcast-cover.jpg).
import { readFileSync } from "node:fs";
import { dataPath } from "./town.js";

export const brandFile = (name, type) => () =>
  new Response(readFileSync(dataPath(`brand/${name}`)), { headers: { "Content-Type": type } });
