// robots.txt. A town that hasn't launched (town.json hidden: true) asks every
// crawler to stay out; otherwise everything is open and the sitemaps listed.
import town from "../lib/town.js";

export function GET() {
  const body = town.hidden
    ? "User-agent: *\nDisallow: /\n"
    : `User-agent: *\nAllow: /\n\nSitemap: ${town.siteUrl}/sitemap-index.xml\nSitemap: ${town.siteUrl}/news-sitemap.xml\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
