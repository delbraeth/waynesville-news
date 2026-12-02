// Podcast feed for the Daily Brief: one episode per brief that has a recording
// in src/data/audio-index.json. Submitted to Apple Podcasts, which polls it.
// From VIDEO_FROM (Nov. 29, 2026) on, an episode carries the day's video
// (src/data/video-index.json) instead of the MP3, and is held until the video
// is listed; if it never comes, a build after noon Eastern releases the MP3
// (see src/lib/video.js). Earlier episodes keep their MP3, so apps don't
// download them again. A video episode also lists its MP3 as a
// podcast:alternateEnclosure, for apps that offer an audio-only choice (Apple
// ignores it). Apple accepts MP4 enclosures from self-hosted feeds ("Video
// podcasts using RSS", podcasters.apple.com/support/3684); its newer HLS video
// route is only open to partner hosting companies.
import { getCollection } from "astro:content";
import supporters from "@data/supporters.json";
import audioIndex from "@data/audio-index.json";
import town, { areaList } from "../lib/town.js";
import { videoFor, wantsVideo, pastVideoDeadline } from "../lib/video.js";

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const hms = (sec = 0) =>
  [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60].map((n) => String(n).padStart(2, "0")).join(":");

export async function GET(context) {
  const site = String(context.site).replace(/\/$/, "");
  const abs = (u) => (/^https?:\/\//.test(u) ? u : site + u);
  const items = audioIndex.items ?? {};

  const now = new Date();
  const hasAudio = (b) => items[b.id]?.url && items[b.id]?.bytes;
  const briefs = (await getCollection("briefs"))
    .filter((b) => b.data.published && !b.data.demo)
    .filter((b) =>
      wantsVideo(b.id) ? videoFor(b.id) || (hasAudio(b) && pastVideoDeadline(b.data.date, now)) : hasAudio(b),
    )
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  const episodes = briefs.map((b) => {
    const v = wantsVideo(b.id) ? videoFor(b.id) : null;
    const a = items[b.id] ?? {};
    const media = v
      ? { url: v.url, bytes: v.bytes, type: "video/mp4", seconds: v.seconds ?? a.seconds }
      : { url: a.url, bytes: a.bytes, type: "audio/mpeg", seconds: a.seconds };
    const page = `${site}/briefs/${b.id}/`;
    // Sponsor first, with contact when listed (editor, 2026-12-02).
    const sp = a.sponsor ? (supporters.items ?? []).find((s) => s.name === a.sponsor || s.name.endsWith(a.sponsor)) : null;
    const spLine = a.sponsor ? `Supported by ${sp?.name ?? a.sponsor}${[sp?.phone, sp?.website].filter(Boolean).length ? ` (${[sp?.phone, sp?.website].filter(Boolean).join(", ")})` : ""}. ` : "";
    const desc = `${spLine}${b.data.dek ?? ""} Read the full edition, with links to every source: ${page}`.trim();
    const pub = new Date((v && v.stored) || a.recorded || b.data.date).toUTCString();
    return `    <item>
      <title>${esc(b.data.title)}</title>
      <link>${esc(page)}</link>
      <guid isPermaLink="false">waynesville-news-brief-${b.id}</guid>
      <pubDate>${pub}</pubDate>
      <description>${esc(desc)}</description>
      <itunes:summary>${esc(desc)}</itunes:summary>
      <enclosure url="${esc(abs(media.url))}" length="${media.bytes}" type="${media.type}"/>
      <itunes:duration>${hms(media.seconds)}</itunes:duration>${v && a.url && a.bytes ? `
      <podcast:alternateEnclosure type="audio/mpeg" length="${a.bytes}" title="Audio only">
        <podcast:source uri="${esc(abs(a.url))}"/>
      </podcast:alternateEnclosure>` : ""}${v?.thumb ? `
      <itunes:image href="${esc(abs(v.thumb))}"/>` : ""}
      <itunes:episodeType>full</itunes:episodeType>
      <itunes:explicit>false</itunes:explicit>
    </item>`;
  });

  const about =
    `${town.name}, ${town.state}'s Daily Brief in about three minutes: schools, local government, events and what's happening around town in ${areaList()}. Every edition, with links to every source, is at ${town.domain}.`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/podcast.xsl"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(town.siteName)} Daily Brief</title>
    <link>${site}/</link>
    <atom:link href="${site}/podcast.xml" rel="self" type="application/rss+xml"/>
    <language>en-us</language>
    <copyright>© ${new Date().getFullYear()} ${esc(town.siteName)}</copyright>
    <description>${esc(about)}</description>
    <itunes:summary>${esc(about)}</itunes:summary>
    <itunes:author>${esc(town.siteName)}</itunes:author>
    <itunes:owner>
      <itunes:name>${esc(town.siteName)}</itunes:name>
      <itunes:email>${esc(town.publisher.email)}</itunes:email>
    </itunes:owner>
    <itunes:image href="${site}/podcast-cover.jpg"/>
    <image>
      <url>${site}/podcast-cover.jpg</url>
      <title>${esc(town.siteName)} Daily Brief</title>
      <link>${site}/</link>
    </image>
    <itunes:category text="News">
      <itunes:category text="Daily News"/>
    </itunes:category>
    <itunes:explicit>false</itunes:explicit>
    <itunes:type>episodic</itunes:type>
    <podcast:locked>no</podcast:locked>
${episodes.join("\n")}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
