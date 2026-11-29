// Compute the next township trustees meeting at build time, from the
// schedule in src/data/town.json (government.township.schedule: for
// Waynesville, the 1st and 3rd Tuesday of each month at 7:00 PM ET, per the
// township's posted minutes/agendas schedule). A township with more than one
// regular meeting lists them as schedule.rules (each { weeks, weekday, hour,
// timeLabel }); week -1 is the last such weekday of the month. Same fixed-label approach as
// nextMeeting.js (Warren County Commissioners) — good enough for a display
// label, not meant to handle rare rescheduled/canceled meetings.

// Hours to ADD to an Eastern wall-clock hour to get UTC: 4 under EDT, 5 under
// EST. Derived from the zone itself rather than hardcoded, so the DST
// transition needs no code change.
import town from "./town.js";
const TWP = town.government.township;
const SCHED = TWP.schedule;
const RULES = SCHED.rules ?? [SCHED];
const TZ = town.timezone;

function etOffsetHours(year, monthIndex, day) {
  const probe = new Date(Date.UTC(year, monthIndex, day, 17, 0, 0));
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, timeZoneName: "longOffset",
  }).formatToParts(probe).find((p) => p.type === "timeZoneName")?.value ?? "GMT-05:00";
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!m) return 5;
  const hrs = Number(m[2]) + Number(m[3]) / 60;
  return m[1] === "-" ? hrs : -hrs;
}

// Meetings in a month, in order: e.g. weeks [1, 3] of weekday 2 = the 1st
// and 3rd Tuesdays; week -1 = the last one.
function meetingDays(year, monthIndex) {
  const dow = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return RULES.flatMap((rule) => {
    const first = 1 + ((rule.weekday - dow + 7) % 7);
    const last = first + Math.floor((length - first) / 7) * 7;
    return rule.weeks.map((w) => ({ day: w === -1 ? last : first + (w - 1) * 7, rule }));
  }).sort((a, b) => a.day - b.day || a.rule.hour - b.rule.hour);
}

export function nextTownshipMeeting(now = new Date()) {
  let year = now.getUTCFullYear();
  let month = now.getUTCMonth();

  for (let i = 0; i < 3; i++) { // this month, then up to 2 more if needed
    const days = meetingDays(year, month);
    for (const { day, rule } of days) {
      // 7:00 PM Eastern. The old hardcoded 23:00 UTC is 7 PM only under EDT;
      // under EST (from Nov 1 2026) 7 PM ET is 00:00 UTC the NEXT day, so a
      // build between 6 and 7 PM on a meeting night rolled the meeting forward
      // and told residents the next one was two weeks away while it was about
      // to start. Derive the offset actually in effect on that date.
      const target = new Date(Date.UTC(year, month, day, rule.hour + etOffsetHours(year, month, day), 0, 0));
      if (target.getTime() > now.getTime()) {
        // Label in Eastern, not UTC: under EST the 7 PM instant is 00:00 UTC
        // the following day, so a UTC label printed the wrong weekday and date.
        const label = target.toLocaleDateString('en-US', {
          weekday: 'short', month: 'short', day: 'numeric', timeZone: TZ,
        });
        return {
          body: TWP.trustees,
          when: target.toISOString(),
          whenLabel: `${label} · ${rule.timeLabel}`,
          location: TWP.meetingPlace,
          source: TWP.url,
        };
      }
    }
    month += 1;
    if (month > 11) { month = 0; year += 1; }
  }
  // Should never happen, but keep a safe fallback rather than throwing.
  return {
    body: TWP.trustees,
    when: now.toISOString(),
    whenLabel: SCHED.label,
    location: TWP.meetingPlace,
    source: TWP.url,
  };
}
