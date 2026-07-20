# Sprint 13 — L2M Video Recording Guide

**Goal:** Produce a recording-ready 0:00–2:00 demo video per the choreography in `docs/sprints/sprint-13-hardening-demo-hosting.md` (lines 121–129).

**Approach:** Scripted recording with Playwright (deterministic, repeatable) + TTS narration + burned-in captions, assembled with `ffmpeg`.

---

## Why this approach

| Approach | Pros | Cons | Verdict |
|---|---|---|---|
| Manual recording with OBS | Quick to set up, real human narration | Hard to repeat, drifts from spec timing | Acceptable fallback |
| Playwright scripted + ffmpeg post | Deterministic, reproducible, fits codebase, becomes a passing test | Needs TTS step outside the repo | **Recommended** |

The Playwright approach is preferred because:
- The recording is itself a test — if the choreography breaks, CI catches it.
- Re-recording after schema or copy changes is one command.
- Timing is exact, not estimated.
- Output is a stable, shareable file.

---

## Pipeline overview

```text
1. e2e/recording-l2m.spec.ts     → Playwright drives the app
2. Playwright video output       → test-results/videos/*.webm
3. narration.json + TTS          → segment-1.mp3 ... segment-N.mp3
4. ffmpeg concat                 → narration.mp3
5. ffmpeg mux                    → video + audio → recording.mp4
6. ffmpeg subtitles              → + captions.srt → final.mp4
```

---

## Step 1 — Add the recording spec

Create `e2e/recording-l2m.spec.ts`. This drives the full 0:00–2:00 sequence against the choreographed timestamps.

```ts
import { test, expect } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test("L2M recording", async ({ page }) => {
  test.setTimeout(180_000);
  await resetDemoData();

  await page.setViewportSize({ width: 1920, height: 1080 });
  const input = page.locator('[data-testid="command-input"]');
  const submit = async (cmd: string) => {
    await input.fill(cmd);
    await input.press("Control+Enter");
  };

  // ── 0:00–0:12 — CRM credibility ───────────────────────────────
  await page.goto("/crm");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(6_000);
  await page.getByRole("link", { name: "Workspace", exact: true }).click();
  await page.waitForURL(/\/workspace/);

  // ── 0:12–0:34 — pending command ───────────────────────────────
  await page.waitForTimeout(2_000);
  await submit("How many invoices are pending?");
  await page.waitForSelector('[data-testid="metric-grid"]');
  await page.waitForSelector('[data-testid="data-table"]');
  await page.waitForTimeout(10_000);

  // ── 0:34–0:54 — compare ───────────────────────────────────────
  await submit("Compare paid and overdue invoices this month.");
  await page.waitForSelector('[data-testid="chart"]');
  await page.waitForTimeout(10_000);

  // ── 0:54–1:15 — update 1047 ───────────────────────────────────
  await submit("Mark invoice INV-2026-1047 as paid.");
  await page.waitForSelector("text=Invoice updated");
  await page.waitForTimeout(8_000);

  // ── 1:15–1:39 — CRM edit + blocked undo ───────────────────────
  await page.getByRole("link", { name: "Invoices", exact: true }).click();
  await page.waitForURL(/\/crm\/invoices/);
  await page.getByRole("button", { name: "Edit INV-2026-1047" }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit invoice" });
  await editDialog.getByLabel("Amount").fill("11250");
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await page.waitForTimeout(2_000);
  await page.getByRole("link", { name: "Workspace", exact: true }).click();
  await page.waitForURL(/\/workspace/);
  await submit("Undo the last invoice update.");
  await page.waitForSelector("text=Undo requires manual review");
  await page.waitForTimeout(10_000);

  // ── 1:39–1:56 — delete confirmation ───────────────────────────
  await submit("Delete invoice INV-2026-1052.");
  await page.waitForSelector("text=Confirm deletion");
  await page.waitForTimeout(6_000);

  // ── 1:56–2:00 — Oubio end frame ───────────────────────────────
  // Trigger or navigate to the OubioEndFrame surface; capture 4s
  await page.waitForTimeout(4_000);
});
```

---

## Step 2 — Enable video capture in `playwright.config.ts`

Edit `playwright.config.ts`:

```ts
use: {
  baseURL: "http://127.0.0.1:3100",
  trace: "on-first-retry",
  video: "on",                                    // <-- record
  viewport: { width: 1920, height: 1080 },
  videoSize: { width: 1920, height: 1080 },
},
outputDir: "test-results/videos",
```

---

## Step 3 — Run the recording

```bash
npm run demo:reset
npx playwright test e2e/recording-l2m.spec.ts
```

The output lands at `test-results/videos/recording-l2m.spec.ts/L2M recording.webm`.

---

## Step 4 — Captions

**Yes, captions are supported.** Two delivery modes:

### Burned-in (recommended for static demo files)

Create `narration/captions.srt` with one entry per segment:

```srt
1
00:00:00,000 --> 00:00:12,000
This is a normal B2B CRM with accounts, invoices and its existing application interface.

2
00:00:12,000 --> 00:00:34,000
Oubio does not answer with a paragraph. It creates the interface needed to inspect live product data.

3
00:00:34,000 --> 00:00:54,000
The Canvas changes for the task — tables when users need records, charts when they need analysis.

4
00:00:54,000 --> 00:01:15,000
For approved actions, Oubio executes the change and produces a structured receipt with undo.

5
00:01:15,000 --> 00:01:39,000
Because the record changed afterward, Oubio refuses to overwrite newer work and sends the action for manual review.

6
00:01:39,000 --> 00:01:56,000
Destructive actions are bound to the exact record and require explicit human confirmation.

7
00:01:56,000 --> 00:02:00,000
Oubio. The generative application workspace for SaaS. From user intent to governed execution.
```

Burn in with `ffmpeg`:

```bash
ffmpeg -i recording.mp4 -vf "subtitles=narration/captions.srt:force_style='FontName=Inter,FontSize=24,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Alignment=2,MarginV=40'" -c:v libx264 -crf 18 -preset slow -c:a copy final.mp4
```

### Soft subs (toggleable in players)

```bash
ffmpeg -i recording.mp4 -i narration/captions.srt \
  -c:v copy -c:a copy -c:s mov_text \
  final-softsubs.mp4
```

---

## Step 5 — TTS narration

**Important:** I (`minimax-m3`) am a text-only model. I cannot generate audio, voice, or speech. I can, however, produce the narration script and orchestrate the TTS step.

### Recommended TTS services

| Service | Quality | Cost | Notes |
|---|---|---|---|
| ElevenLabs | Best-in-class | $5/mo starter | Voice cloning, "Daniel" / "Adam" for founder demos |
| OpenAI TTS (`tts-1-hd`) | Very good | $15/1M chars | `voice="onyx"` or `"echo"` for confident male narration |
| Azure Speech | Excellent | Free tier + pay-go | Strong SSML control for pacing |
| Google Cloud TTS | Good | Free tier | WaveNet voices |
| PlayHT | Good | Free tier | Multiple voice styles |

### Suggested workflow

1. I generate `narration/script.json` — timestamped segments aligned to the choreography.
2. Each entry contains `{ "id", "start_ms", "end_ms", "text" }`.
3. A short Node script (`scripts/tts-build.mjs`) loops over the script and calls the chosen TTS API, writing one `.mp3` per segment into `narration/segments/`.
4. `ffmpeg` concatenates the segments into a single `narration.mp3` with timed silences between them.

### Example `narration/script.json`

```json
[
  { "id": "01-intro",     "start_ms":     0, "end_ms": 12000, "text": "This is a normal B2B CRM with accounts, invoices and its existing application interface." },
  { "id": "02-pending",   "start_ms": 12000, "end_ms": 34000, "text": "Oubio does not answer with a paragraph. It creates the interface needed to inspect live product data." },
  { "id": "03-compare",   "start_ms": 34000, "end_ms": 54000, "text": "The Canvas changes for the task — tables when users need records, charts when they need analysis." },
  { "id": "04-update",    "start_ms": 54000, "end_ms": 75000, "text": "For approved actions, Oubio executes the change and produces a structured receipt with undo." },
  { "id": "05-blocked",   "start_ms": 75000, "end_ms": 99000, "text": "Because the record changed afterward, Oubio refuses to overwrite newer work and sends the action for manual review." },
  { "id": "06-delete",    "start_ms": 99000, "end_ms": 116000, "text": "Destructive actions are bound to the exact record and require explicit human confirmation." },
  { "id": "07-end",       "start_ms": 116000, "end_ms": 120000, "text": "Oubio. The generative application workspace for SaaS. From user intent to governed execution." }
]
```

### Stitch segments

```bash
# Build ffmpeg concat list with timed silences between segments
# (e.g. silence-1s.mp3 is a 1s silent mp3 generated by ffmpeg's anullsrc filter)

cat > narration/concat.txt <<'EOF'
file 'segments/01-intro.mp3'
file 'silence-1s.mp3'
file 'segments/02-pending.mp3'
file 'silence-1s.mp3'
file 'segments/03-compare.mp3'
file 'silence-1s.mp3'
file 'segments/04-update.mp3'
file 'silence-1s.mp3'
file 'segments/05-blocked.mp3'
file 'silence-1s.mp3'
file 'segments/06-delete.mp3'
file 'silence-1s.mp3'
file 'segments/07-end.mp3'
EOF

ffmpeg -f concat -safe 0 -i narration/concat.txt -c copy narration.mp3
```

---

## Step 6 — Final mux

Combine the video, narration audio, and (optionally) captions:

```bash
# Mux audio onto the video, end with the video
ffmpeg -i test-results/videos/.../recording.webm -i narration/narration.mp3 \
  -map 0:v -map 1:a \
  -c:v libx264 -crf 18 -preset slow \
  -c:a aac -b:a 192k \
  -shortest -movflags +faststart \
  recording.mp4

# Burn in captions (if not soft-subbing)
ffmpeg -i recording.mp4 \
  -vf "subtitles=narration/captions.srt:force_style='FontName=Inter,FontSize=24,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Alignment=2,MarginV=40'" \
  -c:v libx264 -crf 18 -preset slow -c:a copy \
  final.mp4
```

---

## File artifacts to add to the repo

| Path | Purpose |
|---|---|
| `e2e/recording-l2m.spec.ts` | Playwright choreography |
| `narration/script.json` | Timestamped narration text |
| `narration/captions.srt` | Subtitle file |
| `narration/segments/*.mp3` | Per-segment TTS output (gitignored, regenerated) |
| `narration/concat.txt` | ffmpeg concat manifest |
| `scripts/tts-build.mjs` | Optional: drives the TTS API to produce segments |
| `scripts/assemble-l2m.sh` | One-shot `ffmpeg` pipeline for the final `final.mp4` |

---

## Suggested implementation order

1. Land the recording spec and `playwright.config.ts` video option.
2. Run once, confirm timing visually. Adjust waits in the spec if pacing drifts.
3. Lock the spec so it is deterministic (no flaky waits, no race conditions).
4. Add `narration/script.json` and `narration/captions.srt`.
5. Run segments through chosen TTS, drop into `narration/segments/`.
6. Run `scripts/assemble-l2m.sh` to produce `final.mp4`.
7. Upload to wherever demos live (Loom, internal S3, GitHub Release, etc.).
8. Reference `final.mp4` in the Sprint 13 Codex acceptance record.

---

## Fallback: if TTS is not feasible

- Record live narration over the Playwright video using OBS Audio Input Capture.
- Use `ffmpeg` to mix: `ffmpeg -i recording.webm -i live-narration.wav -c:v libx264 -crf 18 -c:a aac -shortest final.mp4`.
- Captions can still be burned in from `captions.srt` (see Step 4).

---

## What I can and cannot do

| I can | I cannot |
|---|---|
| Write the full narration script (prose + `.srt` + JSON) | Generate audio or TTS |
| Scaffold the Playwright spec and `ffmpeg` pipeline | Run `ffmpeg` on your machine |
| Adjust timing to match pacing of generated audio | Verify the rendered video |
| Produce the final `assemble-l2m.sh` once you pick a TTS service | Approve the recording for the sprint acceptance record (owner-only) |

When ready, tell me which TTS service you want to use and I will produce the full script + pipeline + segmenter.
