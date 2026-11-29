// Builds a town's business directory from its chamber's member directory
// saved as PDFs, for a chamber whose site blocks automated reading (Lebanon:
// business.lebanonchamber.org, a GrowthZone directory).
//
// How the editor makes the PDFs: on the chamber's member directory, pick one
// "Member Category", Search, and print the results page to PDF (landscape, so
// the right-hand column isn't cut off). One PDF per category; the category
// name and "Results: N" at the top of each page are read from the PDF.
//
//   TOWN=lebanon node scripts/import-chamber-pdf.mjs <category PDFs...>
//
// Then it runs `refresh:directory -- --manual-only`, which merges
// directory-manual.json and drops dead website links, as for Waynesville.
//
// Copied, only as the chamber publishes it: name, address, phone, website and
// the link to the member's chamber page. Not copied: contact names, emails.
// Needs `pdftotext` (poppler-utils).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import town, { dataFile, localRegex } from "./lib/town.mjs";
import { SECTIONS } from "./fetch-directory.mjs";

const pdfs = process.argv.slice(2);
if (!pdfs.length) {
  console.error("usage: TOWN=<town> node scripts/import-chamber-pdf.mjs <category PDFs...>");
  process.exit(2);
}

// Chamber category (GrowthZone's own names) -> directory section. Education,
// government and nonprofit members are left out, as in Waynesville's
// directory (nonprofits are on /community/); a member also filed under a
// business category still appears there.
const CATEGORY = {
  "Agriculture & Outdoor": "farm",
  "Arts, Entertainment, & Recreation": "fun",
  "Automotive": "auto",
  "Business & Professional Services": "pro",
  "Construction, Real Estate, & Home Services": "home",
  "Events & Celebrations": "venues",
  "Health & Wellness": "health",
  "Lodging & Travel": "stay",
  "Manufacturing & Industrial": "other",
  "Pets & Animal": "pets",
  "Restaurants & Food": "food",
  "Retail & Shopping": "shop",
};
const SKIP = new Set(["Education & Childcare", "Government & Public Services", "Nonprofit & Community Organizations"]);
// The PDFs don't show subcategories, so two splits go by the business name.
const REAL_ESTATE = /realt|real estate|propert|\btitle\b|moving|movers/i;
const TECH = /media|marketing|printing|\bprint|\bsigns?\b|\bweb\b|digital|technolog|software|computer/i;

// --- PDF reading ----------------------------------------------------------
// `pdftotext -bbox-layout` gives every word with its position. Cards sit in
// three columns; a run of words belongs to the column its first word starts
// in, so an address that overflows into the next column stays with its card.
const COL_STARTS = [69, 79, 239, 249, 409, 419]; // left edges of card text
const colOf = (x) => (x < 200 ? 0 : x < 380 ? 1 : 2);
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");

function columns(html) {
  const cols = [[], [], []];
  [...html.matchAll(/<page [^>]*>([\s\S]*?)<\/page>/g)].forEach(([, body], page) => {
    for (const [, y0, inner] of body.matchAll(/<line xMin="[\d.]+" yMin="([\d.]+)" xMax="[\d.]+" yMax="[\d.]+">([\s\S]*?)<\/line>/g)) {
      const segs = [];
      for (const [, a, b, c, d, w] of inner.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)) {
        const [x0, wy0, x1, wy1] = [a, b, c, d].map(Number);
        const last = segs.at(-1);
        // Card text starts exactly on these edges; overflow lands anywhere.
        const startsCol = COL_STARTS.some((s) => Math.abs(x0 - s) < 0.5);
        const gap = last ? x0 - last.x1 : 0;
        // Same run unless there's a real gap, a column edge, or the word sits
        // on top of the previous one (text overflowing from the next column).
        if (last && gap < 12 && gap > -1 && !startsCol) {
          last.words.push(unescape(w)); last.x1 = x1; last.h = Math.max(last.h, wy1 - wy0);
        } else segs.push({ x0, x1, h: wy1 - wy0, words: [unescape(w)] });
      }
      for (const s of segs) {
        const t = s.words.join(" ").replace(/[\uE000-\uF8FF]/g, "").trim(); // drop icon glyphs
        if (!t) continue;
        let ci = colOf(s.x0);
        const onEdge = COL_STARTS.some((e) => Math.abs(s.x0 - e) < 0.5) || [51.5, 63.8, 221.5, 391.5].some((e) => Math.abs(s.x0 - e) < 0.5);
        // Text that doesn't start on a column edge is the end of a long line
        // from the card on the left ("…, Lebanon," + "OH 45036").
        const tail = t.length < 30 && /^([A-Za-z .]+,?\s*)?(OH|Ohio)?\s*\d{0,5}$/.test(t) && /OH|Ohio|\d{5}/.test(t);
        if (!onEdge && tail && ci > 0) {
          const left = cols[ci - 1].findLast((l) => l.page === page && Math.abs(l.y - Number(y0)) < 1);
          if (left) { left.t += ` ${t}`; continue; }
        }
        const c = cols[ci], prev = c.at(-1);
        // Two runs in the same column on the same line are one line of text.
        if (prev && prev.page === page && prev.y === Number(y0)) { prev.t += ` ${t}`; prev.h = Math.max(prev.h, s.h); }
        else c.push({ page, y: Number(y0), h: s.h, t });
      }
    }
  });
  for (const c of cols) c.sort((a, b) => a.page - b.page || a.y - b.y);
  return cols;
}

// A card starts with its name in large type, then the link to its chamber
// page (also large), then address, phone and website lines.
function cards(seq) {
  const out = [];
  let cur = null;
  for (let i = 0; i < seq.length; ) {
    const { h, t } = seq[i];
    // The tail of a wrapped chamber link ("er-engineering-and- … 4925375)")
    // isn't a new card: its lines belong to the card above.
    if (h > 13 && cur && /^[a-z0-9]+-[a-z0-9 -]*(\d+\))?$/.test(t)) { i++; continue; }
    if (h > 13 && !t.startsWith("(//") && !/^[\w.-]*\)$/.test(t)) {
      const name = [t];
      let j = i + 1;
      // A name can wrap, even onto a line like "(Warrior Wash)"; the chamber
      // link that follows starts with "(//".
      while (j < seq.length && seq[j].h > 13 && !seq[j].t.startsWith("(//")) name.push(seq[j++].t);
      const link = [];
      while (j < seq.length && seq[j].h > 13 && !/, (OH|Ohio)\b|\d{3}\) /.test(seq[j].t)) {
        link.push(seq[j++].t);
        if (link.at(-1).endsWith(")")) break;
      }
      if (cur) out.push(cur);
      cur = { name: name.join(" "), slug: link.join("").replace(/^.*Details\//, "").replace(/\)$/, ""), body: [] };
      i = j;
      continue;
    }
    if (cur) cur.body.push(t);
    i++;
  }
  if (cur) out.push(cur);
  // A wrapped link can run into another card's address line. Each card's
  // link is also printed in full under its logo, so finish a cut-off one
  // from there.
  const all = seq.map((l) => l.t).join("").replace(/\s+/g, "");
  for (const c of out) {
    if (/-\d+$/.test(c.slug) || !c.slug) continue;
    const prefix = c.slug.replace(/\s+/g, "").replace(/^.*Details\//, "").replace(/^\(\/\/.*$/, "");
    const esc = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = prefix && (all.match(new RegExp(`Details/(${esc}\\d+)\\)`)) ?? all.match(new RegExp(`Details/(${esc}[\\w-]*?-\\d+)\\)`)));
    if (m) c.slug = m[1].replace(/[A-Z]{2}\d{5}/g, ""); // drop an address ("OH45036") that ran into it
  }
  if (process.env.DEBUG) for (const c of out) if (!/-\d+$/.test(c.slug)) console.log("   no chamber link read:", c.name, "|", c.slug);
  return out.filter((c) => /-\d+$/.test(c.slug));
}

const STREET = /^\d+ .*\b(Rd|St|Ave|Dr|Pike|Blvd|Way|Ln|Ct|Court|Road|Street|Drive|Pkwy|Hwy|Route)\b/;
function fields(c, rawAddresses = []) {
  const body = c.body.join("\n").replace(/(https?:\/\/[^\s)]*[-/.])\n([^\s(]+\))/g, "$1$2");
  const at = c.body.findIndex((l) => /, (OH|Ohio)\b/.test(l) || STREET.test(l) || /^P\.?O\.? Box/i.test(l));
  let location = at < 0 ? "" : c.body[at].trim();
  // A long address wraps: "…, Lebanon," then "OH 45036" on the next line.
  const next = at < 0 ? "" : (c.body[at + 1] ?? "").trim();
  if (location && !/(OH|Ohio) \d{5}/.test(location) && /^[A-Za-z ,]*(OH|Ohio)? ?\d{5}$|^[A-Za-z]{0,2},? ?(OH|Ohio)? ?\d{0,5}$/.test(next) && next) location = `${location} ${next}`.replace(/ ,/g, ",");
  const tel = body.match(/tel:(\d{10})/)?.[1];
  const web = body.match(/Visit Website\s*\(?\s*(https?:\/\/\S+?)\)?(?:\s|$)/)?.[1]?.replace(/\)$/, "") ?? "";
  // The plain-text extraction keeps each address line whole and in order,
  // so use the word positions only to find the card's address, then take the
  // full line from there (matched on its first words).
  // A ZIP or "OH" from the card on the left can sit in front ("45036 818 S. US
  // Rt 42"); a 5-digit house number is followed by a street name instead.
  const seen = location.replace(/^((OH|Ohio)\s+|\d{5},\s+|\d{5}\s+(?=\d))+/, "").replace(/ \d{5}(?= [A-Za-z])/g, "");
  const key = seen.slice(0, 25);
  if (key.length > 6) {
    const full = rawAddresses.filter((l) => l.startsWith(key)).sort((a, b) => b.length - a.length)[0];
    location = full ?? seen;
  }
  location = location.replace(/(, (OH|Ohio) \d{5})(, (OH|Ohio) \d{5})+$/, "$1").replace(/([A-Za-z]+, (?:OH|Ohio) \d{5}), \1$/, "$1")
    .replace(/^\d{5}, /, "").replace(/, (\d{5})$/, ", OH $1");
  // A few addresses are cut off at the printed page's edge ("Lebanon, O",
  // "OH 450"): drop the partial end rather than show it.
  location = location.replace(/\s+/g, " ").replace(/,?\s+(OH|Ohio)?\s*\d{1,4}$|,?\s+[A-Z]$|,\s*$/g, "").replace(/,\s*$/, "").trim();
  if (/^\d{1,4}$/.test(location)) location = "";
  // A real number's area code doesn't start with 0 or 1 (those are cut off).
  const phone = tel && /^[2-9]/.test(tel) ? `${tel.slice(0, 3)}-${tel.slice(3, 6)}-${tel.slice(6)}` : "";
  return {
    name: c.name.replace(/[<>]/g, "").replace(/^(.{4,}?) \1\b/, "$1").trim(), // "Union Village Union Village …" (logo text + name)
    location,
    phone,
    website: web,
    source: `https://business.lebanonchamber.org/member-directory/Details/${c.slug}`,
    id: `chamber-${c.slug.match(/(\d+)$/)[1]}`,
  };
}

// --- Build ----------------------------------------------------------------
const LOCAL = localRegex();
const byId = new Map();
const tw = mkdtempSync(join(tmpdir(), "chamber-"));
try {
  for (const pdf of pdfs) {
    const raw = execFileSync("pdftotext", ["-raw", pdf, "-"], { encoding: "utf8" });
    // The category line ends with an icon (a private-use character): keep plain text only.
    const category = (raw.match(/Member Category\n([^\n(]+)/)?.[1] ?? "").replace(/[^\x20-\x7E]/g, "").trim();
    const want = Number(raw.match(/Results: (\d+)/)?.[1] ?? NaN);
    const htmlPath = join(tw, "page.html");
    execFileSync("pdftotext", ["-bbox-layout", pdf, htmlPath]);
    const rawAddresses = raw.split("\n").map((l) => l.trim()).filter((l) => /, (OH|Ohio)\b/.test(l) && !/[()]/.test(l));
    const found = columns(readFileSync(htmlPath, "utf8")).flatMap(cards).map((c) => fields(c, rawAddresses));
    const note = found.length === want ? "" : `  ← the PDF says ${want}`;
    console.log(`${String(found.length).padStart(3)}  ${category || "(no category found)"}${SKIP.has(category) ? " (left out)" : ""}${note}`);
    if (SKIP.has(category)) continue;
    if (!CATEGORY[category]) { console.log(`     unknown category "${category}": add it to CATEGORY`); continue; }
    for (const f of found) {
      let section = CATEGORY[category];
      if (section === "home" && REAL_ESTATE.test(f.name)) section = "realestate";
      if (section === "pro" && TECH.test(f.name)) section = "tech";
      const it = byId.get(f.id) ?? { ...f, sections: [], kinds: [], about: "", local: LOCAL.test(f.location), from: "chamber" };
      if (!it.sections.includes(section)) it.sections.push(section);
      byId.set(f.id, it);
    }
  }
} finally {
  rmSync(tw, { recursive: true, force: true });
}

const items = [...byId.values()].map(({ id, name, location, phone, sections, kinds, source, website, about, local, from }) =>
  ({ id, name, location, phone, sections, kinds, source, website, about, local, from }));
if (items.length < 20) throw new Error(`only ${items.length} listings read — not writing the directory`);
writeFileSync(dataFile("directory.json"), JSON.stringify({ _note: "", updated: new Date().toISOString(), sections: SECTIONS, items }, null, 2) + "\n");
console.log(`${items.length} chamber listings for ${town.name}; merging directory-manual.json and checking websites…`);
const r = spawnSync(process.execPath, [new URL("./fetch-directory.mjs", import.meta.url).pathname, "--manual-only"], { stdio: "inherit" });
process.exit(r.status ?? 1);
