// Spare video feed (see DEPLOY.md §6). Nothing reads it: YouTube gets the
// Daily Brief from /podcast.xml through its podcast RSS import (editor). It was
// built for a Zapier → YouTube upload, which isn't in use. One item per
// Daily Brief edition that has a video in src/data/video-index.json (from
// VIDEO_FROM, Nov. 29, 2026, on), newest first. Zapier uploads each new item
// once, the first time it sees it (guid = the brief URL), so an item only
// appears once its video is stored. Each item has:
//   - <title>: a YouTube-ready title (100 characters at most);
//   - <description>: the dek and the link to the brief, as plain text;
//   - <enclosure>/<media:content>: the MP4 (map it to the Zap's Video field);
//   - <media:thumbnail>: the thumbnail JPG.
import { getPublicBriefs } from "../lib/briefs.js";
import { videoFor, wantsVideo } from "../lib/video.js";
import town from "../lib/town.js";

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const FEED_ITEMS = 10;
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// "Waynesville Daily Brief, Nov. 29: <headline>", cut at a word to fit 100.
export function youtubeTitle(b) {
  const day = dateFmt.format(b.data.date).replace(/^(\w{3}) /, (m, mo) => (mo === "May" ? "May " : `${mo}. `));
  let t = `${town.name} Daily Brief, ${day}: ${b.data.title}`.replace(/[<>]/g, "");
  if (t.length > 100) t = t.slice(0, 99).replace(/\s+\S*$/, "") + "…";
  return t;
}

export async function GET(context) {
  const site = String(context.site).replace(/\/$/, "");
  const { briefs } = await getPublicBriefs();
  const items = [...briefs]
    .filter((b) => wantsVideo(b.id) && videoFor(b.id))
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
    .slice(0, FEED_ITEMS)
    .map((b) => {
      const v = videoFor(b.id);
      const page = `${site}/briefs/${b.id}/`;
      const desc = [
        b.data.dek ?? "",
        `Read today's Daily Brief, with links to every source: ${page}`,
        `Get it free in your inbox every morning at ${site}/`,
      ].filter(Boolean).join("\n\n");
      return `    <item>
      <title>${esc(youtubeTitle(b))}</title>
      <link>${esc(page)}</link>
      <guid isPermaLink="true">${esc(page)}</guid>
      <pubDate>${new Date(v.stored || b.data.date).toUTCString()}</pubDate>
      <description>${esc(desc)}</description>
      <enclosure url="${esc(v.url)}" length="${v.bytes}" type="video/mp4" />
      <media:content url="${esc(v.url)}" medium="video" type="video/mp4" width="1920" height="1080"${v.seconds ? ` duration="${v.seconds}"` : ""} />${v.thumb ? `
      <media:thumbnail url="${esc(v.thumb)}" width="1920" height="1080" />` : ""}
    </item>`;
    });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${town.siteName} — Daily Brief video (for YouTube)</title>
    <link>${site}/</link>
    <atom:link href="${site}/video.xml" rel="self" type="application/rss+xml" />
    <description>The ${town.name} Daily Brief as a video, one item per edition.</description>
    <language>en-us</language>
${items.join("\n")}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
