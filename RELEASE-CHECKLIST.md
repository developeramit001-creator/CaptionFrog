# CaptionFrog release candidate
Base: CaptionFrog-improved.zip. Existing caption export implementation unchanged.

Changes: direct /editor upload handoff with IndexedDB and selected tool, automatic tool art animation with reduced-motion support, responsive tool layouts, audio-only noise page, Studio Voice default, safer comparison, indexable video-to-text landing page using existing caption workflow.

Verification: npm test passed 15/15 using native FFmpeg 7.1.5. This does not validate the browser WASM core, real speech quality, or browser routing. npm ci --offline failed because dependencies were not cached. No production build or browser test was possible here.

Before deployment:
1. npm ci; npm test; npm run build; npm start.
2. At 360, 390, 768, 1024 and 1440px, upload from /tools and each video tool; check direct editor route, selected tool, no duplicate upload, refresh, back, cancel and storage errors. Test audio-only upload separately.
3. Test RNNoise WASM model loading and all presets on real Hindi/English/Hinglish speech, fan/traffic noise and silence. Compare against original and Adobe reference by listening; check lip sync and audio clipping. No Adobe parity claim. If arnndn is unavailable in deployed WASM, do not release noise removal until a compatible core is supplied.
4. Compare existing caption export speed, resolution, bitrate and output against current production on mobile and desktop. Test large files, cancellation and unsupported codecs.
5. Verify canonical host www.captionfrog.com matches production redirects; inspect sitemap, robots, metadata, favicon and structured data. Submit sitemap in Search Console after deploy. No search ranking guarantee.
6. Verify model redistribution license before public release; source noted in TOOLS_REPORT.md. Keep local transcription flag off until independently tested.
7. Preserve existing environment variables and secrets on Vercel; no secrets included in this archive. Deploy preview first, then production only after checks pass.
