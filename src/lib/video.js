// Daily video briefs in the feeds (editor, 2026-11-28): starting with the
// Nov. 29, 2026 edition, /podcast.xml (Apple Podcasts, and YouTube, which
// imports the podcast feed), /facebook.xml (the Zapier → Facebook Zap) and
// /video.xml (a spare video feed; nothing reads it) carry the day's video
// instead of the MP3 or header graphic.
//
// The video is rendered about 10 minutes after the audio and listed in
// src/data/video-index.json by the Daily video brief workflow, which pushes
// main and so rebuilds the site. Until then an edition from VIDEO_FROM on is
// held out of the podcast and Facebook feeds (both post an item once, the first
// time they see it, so it must not go out with the audio and then change). If
// the video never comes, any build after noon Eastern on the edition's date
// releases it the old way (MP3 in the podcast, graphic on Facebook), so an
// edition is never lost. Editions before VIDEO_FROM are unchanged.
import videoIndex from "@data/video-index.json";

export const VIDEO_FROM = "2026-11-29";
export const RELEASE_WITHOUT_VIDEO_UTC_HOUR = 17; // noon EST / 1 p.m. EDT

// The edition's video entry, or null.
export const videoFor = (id) => {
  const v = videoIndex.items?.[id];
  return v?.url && v?.bytes ? v : null;
};

// True if this edition should use video in the feeds (it may not have it yet).
export const wantsVideo = (id) => id >= VIDEO_FROM;

// True once the noon fallback has passed for an edition dated `date`.
export const pastVideoDeadline = (date, now = new Date()) =>
  now.getTime() >= date.getTime() + RELEASE_WITHOUT_VIDEO_UTC_HOUR * 3600 * 1000;

// Ready for a video-era feed: has its video, or the noon fallback has passed.
export const videoReady = (id, date, now = new Date()) =>
  !wantsVideo(id) || Boolean(videoFor(id)) || pastVideoDeadline(date, now);
