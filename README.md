# CaptionForge — browser-only auto caption tool
Next.js 14 · Whisper (Transformers.js) · ffmpeg.wasm. No backend, no database.

## Run
    npm install
    npm run dev      # http://localhost:3000

## Deploy
Push to GitHub, import on Vercel (free). No env vars needed.

## Notes
- First "Generate" downloads the Whisper model (tiny ~40MB, base ~75MB, small ~250MB); the browser caches it afterwards.
- Hinglish = Whisper transcribes in Hindi, then lib/translit.js converts to Roman. Edit any line in the Captions tab.
- Export: libx264 CRF 18, original resolution/fps, audio stream copied. Needs internet once to fetch ffmpeg core (unpkg) and fonts (GitHub).
- Add more styles in lib/styles.js, more fonts in FONTS (+ the Google Fonts link in app/layout.js).

## Accurate transcription (recommended)
Free key from console.groq.com, then:  cp .env.example .env.local  and paste the key.  (On Vercel: add GROQ_API_KEY in Project Settings -> Environment Variables.)
"Best — Cloud" uses Whisper large-v3 through app/api/transcribe. Without a key the app falls back to on-device Whisper Small.

## Free tools (/tools)
The same tools are inside the caption editor (Generate tab). Shared job code: lib/media/jobs.js.
Video to MP3, noise removal and Video to Text. FFmpeg.wasm runs in the browser; no API keys or new packages.

    npm test    # unit tests, plus FFmpeg argument tests when a native ffmpeg is installed

On-device transcription is **off by default** because it has not been benchmarked. To try it, build with
`NEXT_PUBLIC_ENABLE_LOCAL_TRANSCRIPTION=true` (optional `NEXT_PUBLIC_WHISPER_MODEL`, default `onnx-community/whisper-base`).
