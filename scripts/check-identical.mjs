// Proves a refactor didn't change the built site: hashes every file in dist/
// and compares with a saved snapshot. Ignores the two things that change on
// every build: the DTSTAMP line in calendar (.ics) files, the school status
// box's "Checked <time>" stamp (the build's clock) and the Pagefind search
// index.
//
// Compare clean builds (rm -rf .astro node_modules/.astro first): Astro's
// content cache can change the order of same-date stories between a cached and
// a clean build. Cloudflare always builds clean.
//
//   npm run build && node scripts/check-identical.mjs save /tmp/before.json
//   (make the change)
//   npm run build && node scripts/check-identical.mjs compare /tmp/before.json
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";

const DIST = new URL("../dist/", import.meta.url).pathname;
const [mode, file] = process.argv.slice(2);
if (!["save", "compare"].includes(mode) || !file) {
  console.error("usage: node scripts/check-identical.mjs save|compare <snapshot.json>");
  process.exit(2);
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

const hashes = {};
for (const p of walk(DIST)) {
  const rel = path.relative(DIST, p);
  if (rel.startsWith("pagefind/")) continue;
  let buf = readFileSync(p);
  if (rel.endsWith(".ics")) buf = Buffer.from(buf.toString("utf8").replace(/^DTSTAMP:.*$/gm, "DTSTAMP:-"));
  if (rel.endsWith(".html")) buf = Buffer.from(buf.toString("utf8").replace(/Checked \w{3}, \w{3} \d{1,2}, \d{1,2}:\d{2} [AP]M/g, "Checked -"));
  hashes[rel] = createHash("sha256").update(buf).digest("hex");
}

if (mode === "save") {
  writeFileSync(file, JSON.stringify(hashes));
  console.log(`saved ${Object.keys(hashes).length} files to ${file}`);
} else {
  const before = JSON.parse(readFileSync(file, "utf8"));
  const changed = Object.keys(hashes).filter((k) => k in before && before[k] !== hashes[k]);
  const added = Object.keys(hashes).filter((k) => !(k in before));
  const removed = Object.keys(before).filter((k) => !(k in hashes));
  for (const [label, list] of [["changed", changed], ["added", added], ["removed", removed]]) {
    for (const k of list) console.log(`${label}: ${k}`);
  }
  if (changed.length + added.length + removed.length) {
    console.log(`NOT IDENTICAL: ${changed.length} changed, ${added.length} added, ${removed.length} removed`);
    process.exit(1);
  }
  console.log(`IDENTICAL: ${Object.keys(hashes).length} files`);
}
