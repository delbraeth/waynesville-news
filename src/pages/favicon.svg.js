// The browser-tab icon: the first letter of this town's masthead ("W" for
// Waynesville News, "L" for Lebanon News) on the site's red, so each town's
// tabs show its own mark.
import town from "../lib/town.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

export function GET() {
  const letter = town.siteName.trim().charAt(0).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="${esc(town.siteName)}">
  <rect width="64" height="64" rx="11" fill="#9e2b25"/>
  <text x="32" y="45" font-family="Georgia, 'Times New Roman', serif" font-size="40" font-weight="700" fill="#fbf9f5" text-anchor="middle">${esc(letter)}</text>
</svg>
`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
