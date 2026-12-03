// Generate intro/outro options for the audio brief with ElevenLabs music
// (falling back to sound effects), plus a demo of each pair wrapped around a
// recorded brief. Run by the "Make audio jingles" workflow; writes to --out.
//
//   ELEVENLABS_API_KEY=... node scripts/make-jingles.mjs --out dir [--voice public/audio/2026-11-03.mp3 | https://...mp3] [--town lebanon]
//
// --town picks the style set: Waynesville's original three (a-c, style A was
// chosen) or Lebanon's own four (editor, 2026-12-02: a different opening and
// closing for Lebanon). --voice may be a local file or a URL (it's downloaded).
import { writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const out = arg("--out") || "jingles";
let voice = arg("--voice");
const townId = arg("--town") || "waynesville";
const key = process.env.ELEVENLABS_API_KEY;
if (!key) { console.error("ELEVENLABS_API_KEY is not set"); process.exit(1); }
await mkdir(out, { recursive: true });
const API = "https://api.elevenlabs.io/v1";

const WAYNESVILLE_STYLES = {
  a: "warm acoustic guitar and light piano, small-town Midwest morning, gentle and optimistic",
  b: "bright folk banjo and acoustic guitar, friendly hometown morning radio, cheerful",
  c: "soft modern news theme, warm piano, light percussion and a gentle swell, calm and trustworthy",
};
// Lebanon: historic downtown, the Golden Lamb, horse-drawn carriages and the
// LM&M Railroad; its narrator has a light Southern accent. Distinct from
// Waynesville's acoustic guitar and piano.
const LEBANON_STYLES = {
  la: "warm Americana fiddle and acoustic guitar over a light shuffle, historic small-town Ohio main street at sunrise, bright and welcoming",
  lb: "gentle piano with soft strings and a light woodwind melody, nostalgic small railroad town, hopeful and unhurried",
  lc: "light brass and a soft snare roll, hometown parade feel, friendly, confident and upbeat",
  ld: "acoustic guitar with mandolin and soft hand percussion, warm Southern-tinged morning radio, easygoing and cheerful",
};
const STYLES = townId === "lebanon" ? LEBANON_STYLES : WAYNESVILLE_STYLES;
console.log(`jingles for ${townId}: ${Object.keys(STYLES).join(", ")}`);

const PIECES = {
  intro: { seconds: 6, words: "short instrumental intro jingle for a local morning news podcast that builds and ends on a clean, inviting note ready for a voice to start" },
  outro: { seconds: 5, words: "short instrumental outro sting for a local morning news podcast that resolves to a satisfying final chord and fades" },
};

async function music(prompt, seconds) {
  const r = await fetch(`${API}/music?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ prompt, music_length_ms: seconds * 1000 }),
  });
  if (!r.ok) throw new Error(`music HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}
async function sfx(prompt, seconds) {
  const r = await fetch(`${API}/sound-generation?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: prompt, duration_seconds: seconds, prompt_influence: 0.6 }),
  });
  if (!r.ok) throw new Error(`sound-generation HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

const made = [];
for (const [id, style] of Object.entries(STYLES)) {
  for (const [piece, p] of Object.entries(PIECES)) {
    const prompt = `${p.words}; ${style}; no vocals, no spoken words`;
    let buf, via;
    try { buf = await music(prompt, p.seconds); via = "music"; }
    catch (e) {
      console.log(`${piece}-${id}: ${e.message}; trying sound effects`);
      buf = await sfx(prompt, p.seconds); via = "sound-effects";
    }
    const file = `${out}/${piece}-${id}.mp3`;
    await writeFile(file, buf);
    console.log(`wrote ${file} via ${via} (${(buf.length / 1024).toFixed(0)} KB)`);
    made.push({ id, piece, file, via, prompt });
  }
}
await writeFile(`${out}/prompts.json`, JSON.stringify(made, null, 2) + "\n");

// Demo each style around a real recording: intro, 0.4 s gap, voice, gap, outro.
if (voice && /^https?:\/\//.test(voice)) {
  const r = await fetch(voice);
  if (r.ok) { await writeFile(`${out}/voice.mp3`, Buffer.from(await r.arrayBuffer())); voice = `${out}/voice.mp3`; }
  else { console.log(`voice download HTTP ${r.status}; no demos`); voice = undefined; }
}
// --strip-wrap: the recording already carries the current intro/outro (as every
// published brief does: intro, 0.4 s, voice, 0.4 s, outro); cut them off so the
// demos play only the new music around the voice.
if (voice && existsSync(voice) && args.includes("--strip-wrap")) {
  const dur = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
  const start = dur("assets/audio/intro.mp3") + 0.4, end = dur(voice) - dur("assets/audio/outro.mp3") - 0.4;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", voice, "-ss", start.toFixed(2), "-to", end.toFixed(2), "-c:a", "libmp3lame", "-b:a", "96k", `${out}/voice-bare.mp3`]);
  voice = `${out}/voice-bare.mp3`;
  console.log(`voice: stripped the old intro/outro (${start.toFixed(1)}s to ${end.toFixed(1)}s)`);
}
if (voice && existsSync(voice)) {
  for (const id of Object.keys(STYLES)) {
    const demo = `${out}/demo-${id}.mp3`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error",
      "-i", `${out}/intro-${id}.mp3`, "-i", voice, "-i", `${out}/outro-${id}.mp3`,
      "-filter_complex",
      "[0:a]aformat=sample_rates=44100:channel_layouts=stereo,afade=t=out:st=5:d=1[i];" +
      "[1:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=400|400[v];" +
      "[2:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=400|400[o];" +
      "[i][v][o]concat=n=3:v=0:a=1[a]",
      "-map", "[a]", "-b:a", "96k", demo]);
    console.log(`wrote ${demo}`);
  }
}
