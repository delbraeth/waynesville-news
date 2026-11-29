// Runs every daily source refresh for the current town, in order: the county
// sources (the same for every Warren County town), then the town's own
// (src/data/town.json → sources). Each runs as `npm run refresh:<name>` with
// a time limit, and a failure never stops the rest: the run reports it and
// moves on, the way the daily routine treats sources.
//
//   npm run refresh:all              run them all
//   npm run refresh:all -- --list    print the plan without running anything
//   npm run refresh:all -- --only county|town
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import town from "./lib/town.mjs";

const LIMIT_SECONDS = 240;
const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const plan = [
  ...(only && only !== "county" ? [] : (town.sources?.county ?? []).map((n) => ({ group: "county", name: n }))),
  ...(only && only !== "town" ? [] : (town.sources?.town ?? []).map((n) => ({ group: "town", name: n }))),
];
const missing = plan.filter((p) => !pkg.scripts[`refresh:${p.name}`]);
if (missing.length) {
  console.error(`refresh-all: no npm script for ${missing.map((p) => `refresh:${p.name}`).join(", ")}`);
  process.exit(2);
}

if (args.includes("--list")) {
  console.log(`refresh-all for ${town.name}: ${plan.length} sources`);
  for (const p of plan) console.log(`  ${p.group.padEnd(6)} refresh:${p.name.padEnd(16)} ${pkg.scripts[`refresh:${p.name}`]}`);
  process.exit(0);
}

const run = (name) =>
  new Promise((resolve) => {
    const started = Date.now();
    const child = spawn("npm", ["run", "-s", `refresh:${name}`], { stdio: ["ignore", "inherit", "inherit"] });
    const timer = setTimeout(() => child.kill("SIGTERM"), LIMIT_SECONDS * 1000);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      resolve({ name, code, timedOut: signal === "SIGTERM", seconds: Math.round((Date.now() - started) / 1000) });
    });
  });

const results = [];
for (const p of plan) {
  console.log(`\n=== ${p.group}: refresh:${p.name}`);
  results.push({ ...p, ...(await run(p.name)) });
}

console.log(`\nrefresh-all for ${town.name}: summary`);
for (const r of results) {
  const status = r.timedOut ? `TIMED OUT after ${LIMIT_SECONDS}s` : r.code === 0 ? "ok" : `FAILED (exit ${r.code})`;
  console.log(`  ${r.group.padEnd(6)} ${r.name.padEnd(16)} ${status} · ${r.seconds}s`);
}
const bad = results.filter((r) => r.timedOut || r.code !== 0);
console.log(bad.length ? `${bad.length} of ${results.length} sources need a look (the rest refreshed).` : `All ${results.length} sources refreshed.`);
