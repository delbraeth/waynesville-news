# Deploying Waynesville News

**Architecture:** domain + email stay at **Spaceship** → DNS at **Cloudflare** → the static site
auto-deploys on **Cloudflare Pages**. Everything is free except the domain (already owned).

These are the steps only you can do (they need your logins).

## 1. Put the code on GitHub

From the unzipped project folder:

```bash
git init
git add -A
git commit -m "Waynesville News — Phase 1"
# Create an empty repo at github.com/<you>/waynesville-news, then:
git remote add origin https://github.com/<you>/waynesville-news.git
git branch -M main
git push -u origin main
```

(Use the **HTTPS** remote URL above — no SSH key setup needed.)

## 2. Connect Cloudflare Pages

1. Sign in at **dash.cloudflare.com** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select the `waynesville-news` repo.
3. Build settings:
   - **Framework preset:** Astro
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. **Save and Deploy.** You get a free `*.pages.dev` URL — that's your live staging site.

## 3. Point `waynesville.news` at it

1. In the Pages project → **Custom domains** → **Set up a domain** → enter `waynesville.news`.
2. Easiest path: **add the domain to Cloudflare** (Add a Site → Free plan), then at **Spaceship** change the
   domain's **nameservers** to the two Cloudflare gives you. Cloudflare then handles DNS + free SSL and the
   custom domain "just works."
   - Alternative (keep DNS at Spaceship): add the exact CNAME/records Cloudflare specifies in Spaceship's DNS panel.
3. Propagation takes minutes to a few hours. SSL is automatic.

## 4. Keep email working at Spaceship

No change to your mailboxes. If you move nameservers to Cloudflare in step 3, re-create your existing
**MX** records (and **SPF / DKIM / DMARC**) in Cloudflare DNS so `editor@waynesville.news` keeps flowing —
Spaceship lists those values in your email settings. If you keep DNS at Spaceship, nothing changes.

## 5. Ongoing publishing

Every `git push` — a new brief in `src/content/briefs/`, or refreshed `src/data/*.json` — triggers an
automatic rebuild and deploy. That is the entire publish loop.

## 6. Facebook posts (Zapier, outside this repo)

New briefs reach the Waynesville News Facebook page through a **Zapier** Zap that watches an RSS feed
and posts each new item. Nothing in this repo or its GitHub Actions posts to Facebook; to pause, change
or debug those posts, go to the Zap in Zapier.

**Video (from the Nov. 29, 2026 edition on).** Each daily brief item carries the day's video instead
of the header graphic: the MP4 (`https://audio.waynesville.news/video/<date>.mp4?v=…`) in
`<enclosure>`/`<media:content>`, and its thumbnail in `<media:thumbnail>`. Set the Zap's action to
**Facebook Pages → Create Page Video** with the video URL = the item's enclosure URL and the
description = the item's Description. An edition waits for its video (listed in
`src/data/video-index.json` by the Daily video brief workflow, about 10 minutes after the audio); if
none comes by noon Eastern it posts with the graphic as before. Breaking and feature items still use
graphics. The logic is in `src/lib/video.js`.

**YouTube.** YouTube gets the Daily Brief from `/podcast.xml` through YouTube's podcast RSS
import, not from Zapier. Note (2026-11-30): that import posts audio over a still image (the
episode's artwork), even though the feed carries the MP4, so the video itself doesn't reach
YouTube this way. `https://waynesville.news/video.xml` (built by `src/pages/video.xml.js`) is a spare
feed, one item per edition with a video, made for a Zapier → YouTube upload that isn't in use;
nothing reads it.

**Apple Podcasts.** `/podcast.xml` episodes from Nov. 29, 2026 on carry the MP4 (`video/mp4`)
instead of the MP3, with the MP3 kept as a `podcast:alternateEnclosure`. Earlier episodes keep their
MP3. Apple supports MP4 enclosures from self-hosted feeds; its HLS video route is partner-host only.

**Use `https://waynesville.news/facebook.xml`** (built by `src/pages/facebook.xml.js`) for the Zap.
It carries the last 10 daily briefs, one item per edition, and each item has:

- a **daily header graphic**, `https://waynesville.news/cards/<YYYY-MM-DD>.png` (1200×630), in both
  `<enclosure>` and `<media:content>`. It shows the headline, an "Inside today" list of the three lead
  items, and the day's weather. Drawn at build time by `src/lib/brief-card.js` (satori + resvg, using
  the bundled Newsreader font in `src/assets/card-fonts/`);
- a ready-to-post caption in `<description>`: the dek, then the link to the brief.

The brief pages also use that graphic as their `og:image`, so a plain link post shows it as well.

**Breaking news.** To push an alert to Facebook between editions, publish a story in
`src/content/stories/` with `breaking: true` and `breakingAt:` set to the time it broke (ISO with the
ET offset, e.g. `2026-11-15T11:55:00-05:00`). On the next deploy it appears at the top of
`/facebook.xml` as a new item (guid = the story URL), so the Zap posts it once, using a red
"Breaking news" graphic at `/cards/breaking/<story id>.png` (headline, dek and time) and a caption
that starts "🚨 BREAKING:". Breaking items stay in the feed for 14 days. Don't change a breaking
story's file name after it posts: a new URL is a new guid, and Zapier would post it again.

**Feature stories.** For a story that should go to Facebook but isn't urgent (a game preview, a
profile, a feature), use `feature: true` instead of `breaking: true`, with an optional `featureAt:`
(ISO with the ET offset) for the post time. It appears in `/facebook.xml` the same way, so the Zap
posts it once, but with a dark "Feature" graphic at `/cards/feature/<story id>.png` (the story's
`section`, headline, dek and date) and a plain caption: headline, dek, link. Use one flag or the
other, not both. The same 14-day window and "don't rename the file" rule apply.

**Re-posting an edition.** Zapier posts an item only the first time it sees its guid. To post a
daily brief again (say, one that was already in the feed when the Zap was switched on), add
`facebookRepost: 1` to the brief's frontmatter. Its guid becomes `<brief URL>#repost-1`, a new item,
and the Zap posts it on its next check. Bump the number to post it once more. Never lower or remove
it, or the old guid comes back.

Two ways to set up the Zap action:

- **Photo post (biggest image in the feed):** Facebook Pages → *Create Page Photo*. Photo URL = the
  item's enclosure URL; Message = the item's Description.
- **Link post:** Facebook Pages → *Create Page Post*. Link URL = the item's Link; Message = the
  Description. Facebook pulls the graphic from the page's `og:image`.

The older `https://waynesville.news/rss.xml` (briefs and stories, no images) stays as the general feed.
If either feed's URL or item format changes, check the Zap still fires.

## 7. A second town (Lebanon, lebanonoh.news)

Every town is built from this same repo (src/data/towns.json). Each one is its
own Cloudflare Worker with its own domain; Waynesville's settings above don't
change.

1. **Workers & Pages → Create → Import a repository →** this repo, branch `main`.
2. **Project name:** `lebanon-news` (must match `wrangler.lebanon.jsonc`).
3. **Build command:** `npm run build`
4. **Deploy command:** `npx wrangler deploy --config wrangler.lebanon.jsonc`
5. **Non-production branch deploy command:**
   `npx wrangler versions upload --config wrangler.lebanon.jsonc`
6. **Settings → Build → Variables:** add `TOWN` = `lebanon` (build variable,
   not a runtime variable). Without it the build makes Waynesville's site.
7. **Settings → Domains & Routes → Add → Custom domain:** `lebanonoh.news`
   (and `www.lebanonoh.news` if wanted). Cloudflare adds the DNS record itself
   because the domain's DNS is already on Cloudflare.

Until launch, Lebanon's `town.json` has `hidden: true`: robots.txt blocks every
crawler, every page says noindex, and a "Preview" banner shows. Set it to
`false` on launch day.

The Lebanon Worker's Build settings may show a banner saying to set
`"name": "lebanon-news"` in `wrangler.jsonc`. Ignore it and dismiss it: the
banner only reads the default `wrangler.jsonc` (Waynesville's) and doesn't see
`--config wrangler.lebanon.jsonc`. Close without merging any pull request
Cloudflare opens to make that change, because it would point Waynesville's
deploys at the Lebanon Worker.

**Builds for Preview branches is off for the Lebanon Worker** (since
2026-11-30). With it on, every PR branch failed at the upload step with "The
name in your wrangler.jsonc file (lebanon-news) must match the name of your
Worker", even though the build itself passed and `main` deployed fine.
Wrangler raises that error when the Worker named in the config has a different
internal tag than the one Cloudflare's build system expects, so the cause is on
Cloudflare's side; turning the setting off and on didn't fix it. Lebanon still
deploys from `main`. To try previews again, disconnect and reconnect the
repository on the Lebanon Worker; if it still fails, send Cloudflare support a
failed build ID.

Check after the first deploy: `https://lebanonoh.news/robots.txt` should read
`Disallow: /`, and the home page should say "Lebanon News" with the Preview
banner. If it shows Waynesville, the `TOWN` variable is missing.
