# Daily video brief

Turns each day's recorded Daily Brief MP3 into an animated 1080p video for
YouTube. The **Daily video brief** Action (`.github/workflows/daily-video.yml`)
runs after **Daily audio brief** succeeds. It stores the MP4 and a thumbnail on
Cloudflare R2 at `https://audio.waynesville.news/video/<date>.mp4` (and
`.jpg`), using the same bucket and secrets as the daily audio, and also
attaches them to the run as a 14-day download, `video-<date>`. It then lists
the video in `src/data/video-index.json` and pushes `claude/daily` and `main`,
so the site rebuilds and, from the Nov. 29, 2026 edition on, `/podcast.xml`
(Apple Podcasts, and YouTube, which imports the podcast feed), `/facebook.xml`
(Zapier → Facebook) and `/video.xml` (a spare video feed; nothing reads it)
carry the video (see `src/lib/video.js` and DEPLOY.md §6). Nothing here posts
anywhere directly; the Facebook Zap, Apple and YouTube pick up the feeds.

To render a day by hand: Actions → Daily video brief → Run workflow, with a date.

## How a video is made (`make-video.mjs`)
1. **Audio:** the day's MP3 from `src/data/audio-index.json`.
2. **Script:** `make-audio.mjs --script-only`, the same code path the
   recording used, so the words match what was read.
3. **Timing:** `timings.py` transcribes the MP3 with faster-whisper (base.en,
   CPU) only to learn when each word is spoken, then aligns the script's own
   words to those times. Captions always use the script's spelling.
4. **Slides:** `slides.mjs`, one slide per script paragraph:
   - open (greeting + day bite), weather (tiles from `weather.json`)
   - lead stories, each matched to the brief lead it shares the most words with
   - schools, local government, roads, around town, filled from those brief sections
   - sponsor (`supporters.json`), house spot, flagged stories, sign-off
   - on Wednesdays, What We Do Wednesday: a paragraph opening "This week's What We Do
     Wednesday:" gets a slide from the brief's section of that name
   - anything unmatched shows the paragraph's own first sentence
   Every fact on screen comes from the brief or a data file. Lines appear
   as the narrator reaches them; captions highlight each word.
5. **Maps** (`maps.mjs`): a slide whose text names a place in `places.json`
   gets a map with pins; the roads slide draws ODOT's live work-zone outline
   from the OHGO feed. Tiles are OpenStreetMap, cached in `tiles/` (and in the
   Action's cache) so repeat renders don't download them again. Every map
   shows "© OpenStreetMap contributors".
6. **Render:** Playwright steps through `frame.html` at 30 fps and pipes the
   frames into ffmpeg with the audio. About 6 minutes for a 3-minute episode.

## Quality gate
Before rendering, `make-video.mjs` checks that the slides match the narration
and stops (exit 1, nothing attached or stored on R2) if any check fails. The
reasons are listed in the run's summary. It fails when:
- a forecast paragraph has no weather slide, or the slide's high isn't the
  number spoken
- a brief lead never gets its slide, or a lead slide sits over a paragraph
  that isn't the one about it
- a story or section slide shares fewer than 3 words with what's said over it
- a line on screen is cut off at an initial ("The Mary L.")
- under 80% of the script's words were found in the recording (the slides
  would drift from the audio)
- a slide is still building less than 2 s before it leaves (1 s for a
  one-sentence paragraph); pins and routes that appear as the narrator names
  the place are synced to the audio and don't count
- the weather tiles don't come in one day at a time
- a slide draws ODOT's work-zone outline when its narration isn't about that
  work (a road named only as a detour doesn't count)

Pacing: each slide's lines build over the first ~60% of its paragraph, then
hold while the narrator finishes. Weather tiles come in day by day, each as
the narrator names that day.

Leads are paired with script paragraphs by best word overlap across the whole
script, so a weather recap or schools roundup can't take a lead from the
paragraph about it. Paragraphs that open "In schools", "In local government",
"On the roads", "Around town" or "Looking ahead" are always that section.

## Editor graphics
`src/data/video-graphics.json` lists editor-made graphics by date. On that date the
graphic replaces the map on the first sports lead slide it fits (optional `match`
regex), with its caption underneath. A missing image file stops the render; if no
sports lead uses it, the render logs a warning and goes on without it.

## Rules built in
- The Spartan helmet (`spartans-helmet.svg`, designed by the editor) appears
  only on sports lead stories, small, beside the kicker. Never in the
  masthead, intro, sign-off or on other slides.
- No photos yet: the editor's photo library is in `video-prototype/photos/`
  with its rules in `index.json`; wiring it in is a later step.

## Adding a place
Add an entry to `places.json` (`id`, `label`, `match` strings, `lat`, `lon`).
Check the coordinates on a map first. A match followed by Road, Pike, Street
and the like is ignored ("Harveysburg Road" is a road, not the village).

## Run locally
Needs ffmpeg, Python with `faster-whisper`, and the `playwright` package with
Chromium.
```
node scripts/video/make-video.mjs --date 2026-11-23 --out video-out
node scripts/video/make-video.mjs --date 2026-11-23 --out video-out --stills 10,45,90
```
