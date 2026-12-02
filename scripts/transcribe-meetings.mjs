// Transcribe recorded city council meetings with ElevenLabs speech-to-text
// (editor, 2026-12-02). Reads city-meetings.json (scripts/fetch-city-meetings.mjs)
// for meetings that carry an "Audio Recording" document (Lebanon posts one for
// each council work session), transcribes each new one once, and saves:
//   src/data[/towns/<town>]/transcripts/<date>-<kind>.txt   speaker-labeled text
//   src/data[/towns/<town>]/transcripts.json                 the index
// The daily run reads the transcript to summarize the meeting (draft-brief adds
// an editor note pointing to it).
//
// Cost: the API bills speech-to-text by the hour of audio (about $0.20/hour,
// editor 2026-12-02), not from the text-to-speech credits the daily audio uses.
// That is checked on every run: the subscription's credit count is read before
// and after. If the transcript used credits, or fewer credits remain than the
// daily audio needs for the rest of the billing cycle, a warning is written to
// $CREDIT_WARNING_FILE (the workflow opens a GitHub issue from it) and, in the
// second case, nothing is transcribed.
//
// Requires ELEVENLABS_API_KEY. Exits 0 with a message when there is nothing to
// do, so a quiet day doesn't fail the workflow.
import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import town, { dataFile } from "./lib/town.mjs";

const API = "https://api.elevenlabs.io/v1";
const KEY = process.env.ELEVENLABS_API_KEY;
const WARN_FILE = process.env.CREDIT_WARNING_FILE;
const UA = { "User-Agent": `${town.name}DailyBrief/1.0 (${town.domain})` };
const asPath = (p) => (p instanceof URL ? fileURLToPath(p) : String(p));
const INDEX = asPath(dataFile("transcripts.json"));
const DIR = join(dirname(INDEX), "transcripts");
const MODELS = ["scribe_v2", "scribe_v1"];
// Daily audio needs roughly this many credits a day per town that records
// (a ~3,350-character script on eleven_v4_turbo, with headroom).
const DAILY_AUDIO_CREDITS = 1000;
const AUDIO_TOWNS = 2;

const defaults = { maxPerRun: 2, maxMinutes: 240, lookbackDays: 30 };
const readJSON = async (p, fallback) => { try { return JSON.parse(await readFile(p, "utf8")); } catch { return fallback; } };

const warnings = [];
const warn = async (msg) => {
  warnings.push(msg);
  console.log(`::warning::${msg}`);
  if (WARN_FILE) await appendFile(WARN_FILE, `- ${msg}\n`);
};

async function subscription() {
  const r = await fetch(`${API}/user/subscription`, { headers: { "xi-api-key": KEY } });
  if (!r.ok) throw new Error(`subscription HTTP ${r.status}`);
  const s = await r.json();
  return { used: s.character_count, limit: s.character_limit, left: s.character_limit - s.character_count, resetUnix: s.next_character_count_reset_unix, tier: s.tier };
}

// Speaker-labeled paragraphs from the word list ("Speaker 3: ...").
function labeled(result) {
  const words = (result.words ?? []).filter((w) => w.type === "word" || w.type === "spacing");
  if (!words.some((w) => w.speaker_id)) return (result.text ?? "").trim() + "\n";
  const out = [];
  let cur = null, buf = "";
  for (const w of words) {
    const spk = w.speaker_id ?? cur;
    if (w.type === "word" && spk !== cur) {
      if (buf.trim()) out.push(`${label(cur)}: ${buf.trim()}`);
      cur = spk; buf = "";
    }
    buf += w.text;
  }
  if (buf.trim()) out.push(`${label(cur)}: ${buf.trim()}`);
  return out.join("\n\n") + "\n";
}
const label = (id) => `Speaker ${Number(String(id ?? "speaker_0").replace(/\D/g, "") || 0) + 1}`;

async function transcribe(audio) {
  const form = new FormData();
  form.set("file", new Blob([audio], { type: "audio/mpeg" }), "meeting.mp3");
  form.set("language_code", "en");
  form.set("diarize", "true");
  form.set("tag_audio_events", "false");
  let last = "";
  for (const model of MODELS) {
    form.set("model_id", model);
    const r = await fetch(`${API}/speech-to-text`, { method: "POST", headers: { "xi-api-key": KEY }, body: form, signal: AbortSignal.timeout(25 * 60_000) });
    if (r.ok) return { model, result: await r.json() };
    last = `${model}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`;
    console.log(`speech-to-text ${last}`);
  }
  throw new Error(`speech-to-text failed (${last})`);
}

async function main() {
  if (!KEY) { console.error("ELEVENLABS_API_KEY is not set"); process.exit(1); }
  const meetings = (await readJSON(dataFile("city-meetings.json"), {})).items ?? [];
  const index = await readJSON(INDEX, { items: [] });
  const cfg = { ...defaults, ...(index._config ?? {}) };
  // Never transcribe a meeting twice (editor, 2026-12-02): skip a recording
  // already in the index, matched by its link or by the meeting's date and type
  // (so a re-uploaded or renamed file isn't paid for again).
  const done = new Set((index.items ?? []).flatMap((i) => [i.audio, `${i.dateISO}|${i.kind}`]));
  const cutoff = new Date(Date.now() - cfg.lookbackDays * 86_400_000).toISOString().slice(0, 10);

  const todo = meetings
    .filter((m) => m.dateISO >= cutoff)
    .map((m) => ({ ...m, audio: m.docs.find((d) => /audio/i.test(d.label))?.link }))
    .filter((m) => m.audio && !done.has(m.audio) && !done.has(`${m.dateISO}|${m.kind}`))
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO))
    .slice(0, cfg.maxPerRun);
  if (!todo.length) { console.log("transcribe: no new meeting recordings"); return; }

  let sub = await subscription();
  const daysLeft = Math.max(1, Math.ceil((sub.resetUnix * 1000 - Date.now()) / 86_400_000));
  const reserve = daysLeft * DAILY_AUDIO_CREDITS * AUDIO_TOWNS;
  console.log(`credits: ${sub.left} left of ${sub.limit} (${sub.tier}); ${daysLeft} days to reset; reserve for daily audio ${reserve}`);
  if (sub.left < reserve) {
    await warn(`ElevenLabs credits are low: ${sub.left} left of ${sub.limit}, ${daysLeft} days before they reset. The daily audio needs about ${reserve}. Meeting transcription is paused until then; ${todo.length} recording(s) waiting.`);
    return;
  }

  await mkdir(DIR, { recursive: true });
  for (const m of todo) {
    const res = await fetch(m.audio, { headers: UA, signal: AbortSignal.timeout(10 * 60_000) });
    if (!res.ok) { console.log(`transcribe: ${m.dateISO} audio HTTP ${res.status}; will retry next run`); continue; }
    const audio = Buffer.from(await res.arrayBuffer());
    const before = await subscription();
    const { model, result } = await transcribe(audio);
    const words = (result.words ?? []).filter((w) => w.type === "word");
    const minutes = words.length ? Math.round(words.at(-1).end / 60) : null;
    if (minutes && minutes > cfg.maxMinutes) console.log(`transcribe: note, ${minutes} minutes is over the ${cfg.maxMinutes}-minute guide`);
    const slug = m.kind.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const file = join(DIR, `${m.dateISO}-${slug}.txt`);
    const head = `${town.government?.city?.council ?? "Council"} — ${m.kind}, ${m.dateLabel}\nMachine transcript (ElevenLabs ${model}) of the city's audio recording: ${m.audio}\nSpeaker numbers are assigned by the software and are not names. Check names and figures against the agenda, packet and minutes before publishing.\n\n`;
    await writeFile(file, head + labeled(result));

    await new Promise((r) => setTimeout(r, 15_000)); // let the usage counter settle
    const after = await subscription();
    const creditsUsed = after.used - before.used;
    if (creditsUsed > 0) await warn(`Transcribing the ${m.kind.toLowerCase()} of ${m.dateLabel} (${minutes ?? "?"} min) used ${creditsUsed} ElevenLabs credits, so speech-to-text is drawing on the daily audio's credits. ${after.left} of ${after.limit} left.`);
    sub = after;

    index.items = [
      { dateISO: m.dateISO, dateLabel: m.dateLabel, kind: m.kind, audio: m.audio, file: relative(process.cwd(), file), minutes, words: words.length, model, creditsUsed, transcribed: new Date().toISOString() },
      ...(index.items ?? []),
    ].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
    index.updated = new Date().toISOString();
    index.credits = { left: after.left, limit: after.limit, checked: index.updated };
    await writeFile(INDEX, JSON.stringify(index, null, 2) + "\n");
    console.log(`transcribed ${m.dateISO} ${m.kind}: ${minutes} min, ${words.length} words, ${creditsUsed} credits -> ${relative(process.cwd(), file)}`);
  }
}

main().catch(async (e) => {
  console.error("transcribe failed:", e.message);
  process.exit(1);
});
