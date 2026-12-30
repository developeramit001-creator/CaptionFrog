# CaptionFrog free tools: implementation report (26 Dec 2026)

## Update, 27 Dec 2026
- One screen (`/tools`): upload once, then pick Add captions, Remove noise, Get text, Get audio or Change frame.
  The Home upload sheet shows the same five cards. This replaces the tabs and six-item sheet described earlier.
- New **Change frame**: 9:16, 4:5, 1:1, 16:9 with blurred background, black borders or crop. Re-encodes (x264 CRF 20).
- After a noise or frame result: continue with that video (captions, noise, frame) without uploading again, or go back to the original.
- Editor menu item is now "All tools". Captions already made for a file appear as text automatically.
- Retested: 16 `npm test` checks; new flows in a phone-sized browser; editor before/after comparison (desktop and mobile)
  unchanged. Same limits as below: no `next build`, no real FFmpeg.wasm, no real phones.

## Update 2, 27 Dec 2026: one-screen flow
- A plain Home upload now opens `/tools` directly (no popup). Style-first upload and editor "New video" are unchanged.
- One screen: current file, tool bar (Captions, Noise, Text, MP3, Frame), one panel. Each noise or frame change becomes the
  current file, with tappable earlier versions and Undo. Noise removal is now a single button.
- The editor's Generate tab also offers Remove noise, Get audio and Change frame.
- Where this differs from the notes below (tool sheet, separate results, separate clean-video button), this section is current.

## Update 3, 27 Dec 2026: everything inside the caption editor (current behaviour)
- A Home upload opens the caption editor again. The Generate tab holds noise removal, text/subtitles (TXT, SRT, VTT, ASS,
  translated copies) and MP3; frame and export stay in the Frame tab. No redirects.
- "Use clean audio" swaps the video under the same captions and style; the original can be restored.
- One tool per page; `/tools` is a list of links; new `/resize-video`. Older notes below about a one-screen `/tools` are replaced.
- Checked: `npm test`, `npm run build`, headless Chromium with real FFmpeg.wasm 0.12.6 (caption and translate APIs mocked).
  Not checked: real phones, real API keys, long or large videos.

## Do these before deploying
1. `npm ci && npm run build`. **Not run**: the workspace blocked the package registry.
2. Test the tools with the real FFmpeg.wasm core (0.12.6). Tests used native FFmpeg 6.1.1; the core is an older FFmpeg.
   Check in particular: noise removal (`afftdn`, `asendcmd` noise learning), WORKERFS file mounting, cancel, MP4 export.
3. Test on a real Android Chrome and iPhone Safari.
4. Run Lighthouse on `/` and the new pages, before and after.
5. Regenerate captions once with your real keys (tests mocked `/api/transcribe`).

## Status against the brief
| Item | Status |
|---|---|
| Upload once, tool selection, tool-first pages, style-first flow unchanged | Done |
| Video to MP3 (128/192/320, original stream, preview, progress, cancel, retry) | Done |
| Noise removal, before/after, Light/Balanced/Strong, clean MP3, clean video | Done, using FFmpeg signal processing, **not an AI model** |
| Transcript from existing captions; edit, copy, TXT/SRT/VTT | Done |
| New transcription of a file (on-device Whisper) | Written, **off by default, never run against a real model** |
| Automatic language detection for on-device transcription | **Not done** (captions reused from the editor keep your provider's detection) |
| Transcription and AI denoise model comparison, WER, speed, memory benchmarks | **Not done**: models could not be downloaded |
| Lighthouse before/after | **Not done** |
| Background music | Not started, as requested |

## Changes
Added: `lib/media/` (format, engine, store, transcribe, whisper.worker), `components/tools/` (ToolWorkspace,
ToolSheet, ToolLanding, tasks, tools.css), pages `/tools`, `/video-to-mp3`, `/video-to-text`, `/audio-noise-remover`,
`/video-noise-remover`, `tests/`, this report.

Modified: `app/CaptionFrogStudio.jsx` (tool sheet on Home upload, "Audio tools" menu item, `?open=captions` hand-off,
one Home link), `components/PublicNav.js`, `app/features/page.js`, `app/sitemap.js`, `package.json` (`test` script), `README.md`.

Not touched: caption APIs, `lib/export.js`, `lib/project-db.js`, existing CSS. No new dependencies.

Behaviour change: a plain upload on Home now shows the tool sheet first (one extra tap to reach captions).

## Architecture
- One lazy FFmpeg instance for tools, one job at a time; nothing loads until a job starts.
- Separate IndexedDB (`captionfrog-tools-v1`), so saved projects are not migrated. It holds the current file and its results;
  replacing the file deletes them. "Remove from device" clears this database, not editor projects.
- Video export copies the picture stream; it re-encodes (x264 CRF 18) only if MP4 cannot hold it, and says so.
- Limits (chosen, **not measured on devices**): 1 GB per file, 30 minutes for noise removal.

## Test results
- Baseline: the repository has no lint or test scripts, and the build could not be run.
- `npm test`: 16 unit and native-FFmpeg tests pass (duration, bitrates, voice level, timing, bit-identical picture).
- Browser (headless Chromium, esbuild bundle, React 19 instead of your 18, FFmpeg.wasm replaced by native FFmpeg):
  tool flows, reload, replace, cancel, retry, silent/broken files, transcript downloads.
- Before vs after, desktop: caption generation (mocked API), edit, undo, SRT, restore after reload, MP4 export arguments
  and style-first flow were identical. Mobile: upload, caption rows and horizontal overflow were identical.
- Not covered: translation, fonts/motion controls, timeline dragging, aspect ratios, saved-project list, real devices.

## Noise removal measurements (synthetic only)
Synthetic speech (FFmpeg flite) mixed with generated white, fan-like and hum-like noise at 5/15/25 dB SNR:
pause noise fell about 7-9 dB (Light), 14-15 dB (Balanced), 24-26 dB (Strong). Speech level changed under 0.5 dB at
15 dB SNR and above; at 5 dB SNR with rumble, Strong lowered it by up to 3.6 dB. These are **not** real recordings,
and nobody has listened to the output. Please listen to your own fan, AC, traffic and phone-mic clips.
Speed and memory were not measured.

## Licences and cost
- `@ffmpeg/ffmpeg` wrapper: MIT. The core you already ship includes x264 (GPL); confirm your obligations.
- If you enable transcription: Transformers.js 3.8.0 (Apache-2.0) from jsDelivr and `onnx-community/whisper-base`
  from Hugging Face. Verify the model page's licence, size and terms before turning it on.
- Possible AI denoise upgrade: DeepFilterNet (MIT or Apache-2.0).
- No paid API is used by the new tools. The engine and models come from public CDNs; only your page assets add hosting load.

## Turning on transcription
Set `NEXT_PUBLIC_ENABLE_LOCAL_TRANSCRIPTION=true`, try Hindi, English and Hinglish clips with `whisper-base` and
`whisper-small` (`NEXT_PUBLIC_WHISPER_MODEL`), and compare against hand-typed references before releasing.

## Existing issue found (not changed)
`app/api/deepgram-token/route.js` has its production security checks commented out. The shared `guard()` still applies,
but it accepts requests with no `Origin` header and limits per server instance, so a script could use your Deepgram credit.

## Local setup and rollback
`npm ci`, `npm test`, `npm run dev`. To roll back: `git apply -R captionfrog-tools.patch` if you applied the patch,
or redeploy your previous commit. Deploying to a preview first is recommended. Nothing was deployed.

## Update: noise removal and export fixes
- Noise removal now uses RNNoise (FFmpeg `arnndn`) with the model in `public/models/voice.rnnn` (conjoined-burgers, from github.com/GregorR/rnnoise-models). This replaces the older `afftdn` description above.
- 10 fonts, including Poppins, exported with no captions. Fixed with the `ass` name in `lib/styles.js`.
- Export font size now matches the preview (metrics in `lib/styles.js` measured against libass).
