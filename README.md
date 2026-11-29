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
