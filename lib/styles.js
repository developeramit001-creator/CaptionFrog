// FONTS: lh  = (winAscent+winDescent)/unitsPerEm. libass treats the ASS Fontsize as this line height,
//              so ASS size = CSS px * lh (measured: export caption size now matches the preview).
//        off = cap-centre offset from line-centre in libass (em); co = same in the browser (CSS). Their difference
//              is applied to the ASS y position so the text sits where the preview shows it.
//        w   = CSS weight of the single font file we load; dev = has Devanagari glyphs.
export const GF = 'https://raw.githubusercontent.com/google/fonts/main';
export const FONTS = {
  'Bebas Neue': { file: 'BebasNeue-Regular.ttf', dir: 'ofl/bebasneue', lh: 1.3, off: -0.05, co: -0.05, w: 400, dev: false },
  'Anton': { file: 'Anton-Regular.ttf', dir: 'ofl/anton', lh: 1.733, off: 0.108, co: -0.006, w: 400, dev: false },
  'Archivo Black': { file: 'ArchivoBlack-Regular.ttf', dir: 'ofl/archivoblack', lh: 1.347, off: 0.018, co: -0.01, w: 400, dev: false },
  'Luckiest Guy': { file: 'LuckiestGuy-Regular.ttf', dir: 'apache/luckiestguy', lh: 1.226, off: 0.019, co: -0.145, w: 400, dev: false },
  'Bangers': { file: 'Bangers-Regular.ttf', dir: 'ofl/bangers', lh: 1.757, off: 0.162, co: -0.009, w: 400, dev: false },
  'Bowlby One': { file: 'BowlbyOne-Regular.ttf', dir: 'ofl/bowlbyone', lh: 1.566, off: -0.043, co: -0.043, w: 400, dev: false },
  'Righteous': { file: 'Righteous-Regular.ttf', dir: 'ofl/righteous', lh: 1.242, off: 0.014, co: 0.014, w: 400, dev: false },
  'Poppins': { file: 'Poppins-ExtraBold.ttf', dir: 'ofl/poppins', lh: 1.762, off: -0.101, co: -0.004, w: 800, dev: true },
  'Pacifico': { file: 'Pacifico-Regular.ttf', dir: 'ofl/pacifico', lh: 1.935, off: 0.09, co: 0.005, w: 400, dev: false },
  'Hind': { file: 'Hind-Bold.ttf', dir: 'ofl/hind', lh: 1.601, off: -0.085, co: -0.085, w: 700, dev: true },
  'Passion One': { file: 'PassionOne-Bold.ttf', dir: 'ofl/passionone', lh: 1.101, off: -0.026, co: -0.026, w: 700, dev: false },
  'Paytone One': { file: 'PaytoneOne-Regular.ttf', dir: 'ofl/paytoneone', lh: 1.63, off: 0.091, co: 0.071, w: 400, dev: false },
  'Titan One': { file: 'TitanOne-Regular.ttf', dir: 'ofl/titanone', lh: 1.145, off: 0.043, co: 0.043, w: 400, dev: false },
  'Shrikhand': { file: 'Shrikhand-Regular.ttf', dir: 'ofl/shrikhand', lh: 1.458, off: -0.037, co: -0.037, w: 400, dev: false },
  'Russo One': { file: 'RussoOne-Regular.ttf', dir: 'ofl/russoone', lh: 1.205, off: -0.026, co: -0.026, w: 400, dev: false },
  'Chewy': { file: 'Chewy-Regular.ttf', dir: 'apache/chewy', lh: 1.282, off: -0.037, co: -0.037, w: 400, dev: false },
  'Permanent Marker': { file: 'PermanentMarker-Regular.ttf', dir: 'apache/permanentmarker', lh: 1.427, off: 0.026, co: 0.026, w: 400, dev: false },
};
export const fontUrl = (name) => `${GF}/${FONTS[name].dir}/${FONTS[name].file}`;
export const GOOGLE_CSS =
  'https://fonts.googleapis.com/css2?' +
  Object.entries(FONTS).map(([n, f]) => `family=${n.replace(/ /g, '+')}:wght@${f.w}`).join('&') +
  '&family=Manrope:wght@400;500;600;700;800&family=Instrument+Serif:ital@0;1&display=swap';

// anim: none | pop | reveal | slide | fade | zoom     sw: stroke width (fraction of font size)
// box: line background colour or null                 dim: fade the words that are not being spoken
const S = (id, name, font, o) => ({ id, name, font, group: 'bold', upper: false, c1: '#FFFFFF', c2: '#FFD300', stroke: '#000000', sw: 0.12, box: null, anim: 'pop', dim: false, glow: false, ...o });
export const STYLES = [
  S('bebas', 'Bebas Pop', 'Bebas Neue', { upper: true, sw: 0.14 }),
  S('hormozi', 'Hormozi', 'Anton', { upper: true, c2: '#38F26B', sw: 0.16 }),
  S('mrbeast', 'Viral', 'Passion One', { upper: true, c2: '#FFE600', sw: 0.2 }),
  S('pink', 'Pink Box', 'Poppins', { sw: 0, box: '#FF0079', anim: 'slide' }),
  S('whitebox', 'White Box', 'Poppins', { group: 'clean', c1: '#111111', c2: '#FF0079', sw: 0, box: '#FFFFFF', anim: 'slide' }),
  S('dark', 'Dark Box', 'Poppins', { group: 'clean', c2: '#FFD300', sw: 0, box: '#111111', anim: 'zoom' }),
  S('luck', 'Luckiest', 'Luckiest Guy', { upper: true, c2: '#FF4D4D', sw: 0.18, anim: 'reveal' }),
  S('comic', 'Comic', 'Bangers', { upper: true, c2: '#00E5FF', sw: 0.16 }),
  S('heavy', 'Heavy', 'Archivo Black', { c2: '#FFE600', sw: 0.12, anim: 'reveal' }),
  S('titan', 'Titan', 'Titan One', { c2: '#FF3D81', sw: 0.14 }),
  S('paytone', 'Sunset', 'Paytone One', { c2: '#FF7A00', sw: 0.14, anim: 'zoom' }),
  S('neon', 'Neon', 'Poppins', { upper: true, c2: '#FF2BD6', stroke: '#2a003a', sw: 0.06, glow: true, anim: 'fade' }),
  S('cyber', 'Cyber', 'Righteous', { upper: true, c2: '#00FFA3', stroke: '#001a12', sw: 0.1, glow: true, anim: 'slide' }),
  S('bold', 'Bold Pop', 'Bowlby One', { c2: '#8B5CFF', sw: 0.12 }),
  S('gold', 'Gold', 'Shrikhand', { c1: '#FFF1C2', c2: '#FFB300', stroke: '#5a2d00', sw: 0.1, anim: 'zoom' }),
  S('script', 'Script', 'Pacifico', { group: 'clean', c2: '#FFB347', anim: 'fade' }),
  S('marker', 'Marker', 'Permanent Marker', { c2: '#FFE600', sw: 0.1, anim: 'reveal' }),
  S('chewy', 'Chewy', 'Chewy', { c2: '#7CFF6B', sw: 0.14 }),
  S('karaoke', 'Karaoke', 'Poppins', { group: 'clean', c2: '#FFD300', sw: 0.08, dim: true, anim: 'none' }),
  S('russo', 'Minimal', 'Russo One', { group: 'clean', upper: true, c2: '#4DA3FF', sw: 0.08, dim: true, anim: 'fade' }),
  S('clean', 'Clean', 'Poppins', { group: 'clean', sw: 0.1, anim: 'none' }),
  // ── new looks (same fonts and the same render pipeline, so export stays identical to the preview) ──
  S('soft', 'Soft White', 'Poppins', { group: 'clean', c2: '#FFFFFF', sw: 0.05, anim: 'fade' }),
  S('smoke', 'Smoke Box', 'Poppins', { group: 'clean', c2: '#E8CB84', sw: 0, box: '#1E2723', anim: 'fade' }),
  S('mint', 'Mint Karaoke', 'Poppins', { group: 'clean', c2: '#5CF2B0', sw: 0.08, dim: true, anim: 'none' }),
  S('rose', 'Rosé Box', 'Poppins', { group: 'clean', c1: '#3A1620', c2: '#B3123F', sw: 0, box: '#F6D3DA', anim: 'slide' }),
  S('sand', 'Sand Box', 'Poppins', { group: 'clean', c1: '#2A2113', c2: '#9A6B00', sw: 0, box: '#EFE2C0', anim: 'zoom' }),
  S('ember', 'Ember', 'Anton', { upper: true, c1: '#FFF4E0', c2: '#FF6A1A', sw: 0.14, anim: 'reveal' }),
  S('lime', 'Lime Block', 'Bowlby One', { c1: '#0E1410', c2: '#127A2E', sw: 0, box: '#C6FF3D', anim: 'zoom' }),
  S('ice', 'Ice Glow', 'Righteous', { upper: true, c2: '#8FE3FF', stroke: '#04202b', sw: 0.08, glow: true, anim: 'fade' }),
  S('amberglow', 'Amber Glow', 'Bebas Neue', { upper: true, c2: '#FFB020', stroke: '#2a1600', sw: 0.06, glow: true, anim: 'fade' }),
  S('ink', 'Ink Pop', 'Archivo Black', { c2: '#C6FF3D', sw: 0.14, dim: true }),
  S('editorial', 'Editorial', 'Poppins', { group: 'premium', c1: '#FFF4DB', c2: '#E9A64A', anim: 'fade', sw: 0.08 }),
  S('film', 'Film Titles', 'Bebas Neue', { group: 'premium', c1: '#FFF9EC', c2: '#E8C66B', anim: 'fade', sw: 0.08 }),
  S('ruby', 'Ruby Punch', 'Anton', { group: 'premium', c1: '#FFFFFF', c2: '#FF5353', anim: 'pop', sw: 0.08 }),
  S('jade', 'Jade Studio', 'Righteous', { group: 'premium', c1: '#E5FFF1', c2: '#56E6A0', anim: 'slide', sw: 0.08 }),
  S('champagne', 'Champagne', 'Shrikhand', { group: 'signature', c1: '#FFF4D5', c2: '#E8A94D', anim: 'zoom', sw: 0.08 }),
  S('electric', 'Electric Lime', 'Anton', { group: 'signature', c1: '#FFFFFF', c2: '#D7FF42', anim: 'reveal', sw: 0.08 }),
  S('peach', 'Peach Editorial', 'Poppins', { group: 'signature', c1: '#FFF3E8', c2: '#FF9A76', anim: 'fade', sw: 0.08 }),
  S('mono', 'Monochrome', 'Archivo Black', { group: 'signature', c1: '#FFFFFF', c2: '#BDBDBD', anim: 'none', sw: 0.08 }),
  S('hindi', 'Hindi Classic', 'Hind', { group: 'clean', c1: '#FFFFFF', c2: '#FFCC55', anim: 'none', sw: 0.08 }),
  S('coral', 'Coral Pop', 'Passion One', { group: 'bold', c1: '#FFFFFF', c2: '#FF795C', anim: 'pop', sw: 0.08 }),
  S('forest', 'Forest Film', 'Bebas Neue', { group: 'premium', c1: '#F3F5D8', c2: '#A8DB75', anim: 'slide', sw: 0.08 }),
  S('cream', 'Cream Script', 'Pacifico', { group: 'signature', c1: '#FFF1D6', c2: '#FFB56B', anim: 'fade', sw: 0.08 }),
  S("studio-documentary", "Documentary", "Poppins", { "group": "clean", "c1": "#FFFFFF", "c2": "#FFFFFF", "anim": "none", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-quiet-talk", "Quiet Talk", "Hind", { "group": "clean", "c1": "#FFF5E5", "c2": "#FFF5E5", "anim": "fade", "box": null, "sw": 0.07, "upper": false, "dim": true }),
  S("studio-paper-notes", "Paper Notes", "Poppins", { "group": "clean", "c1": "#242018", "c2": "#9A411C", "anim": "none", "box": "#F7EAD3", "sw": 0, "upper": false, "dim": false }),
  S("studio-news-desk", "News Desk", "Russo One", { "group": "clean", "c1": "#FFFFFF", "c2": "#FFD45C", "anim": "none", "box": "#18232A", "sw": 0, "upper": false, "dim": false }),
  S("studio-soft-spoken", "Soft Spoken", "Poppins", { "group": "clean", "c1": "#F7F7F7", "c2": "#B9E4D0", "anim": "fade", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-cherry-slam", "Cherry Slam", "Anton", { "group": "bold", "c1": "#FFFFFF", "c2": "#FF334F", "anim": "slam", "box": null, "sw": 0.12, "upper": true, "dim": false }),
  S("studio-sports-arena", "Sports Arena", "Bebas Neue", { "group": "bold", "c1": "#FFFFFF", "c2": "#F9FF43", "anim": "bounce", "box": null, "sw": 0.12, "upper": true, "dim": false }),
  S("studio-comic-splash", "Comic Splash", "Bangers", { "group": "bold", "c1": "#FFF3A3", "c2": "#FF8C42", "anim": "pulse", "box": null, "sw": 0.12, "upper": true, "dim": false }),
  S("studio-street-marker", "Street Marker", "Permanent Marker", { "group": "bold", "c1": "#FFFFFF", "c2": "#FFDD55", "anim": "pop", "box": null, "sw": 0.12, "upper": true, "dim": false }),
  S("studio-mango-punch", "Mango Punch", "Titan One", { "group": "bold", "c1": "#FFFFFF", "c2": "#FFB52E", "anim": "bounce", "box": null, "sw": 0.12, "upper": true, "dim": false }),
  S("studio-opening-credits", "Opening Credits", "Bebas Neue", { "group": "cinematic", "c1": "#F5E8D2", "c2": "#F5E8D2", "anim": "fade", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-midnight-cinema", "Midnight Cinema", "Russo One", { "group": "cinematic", "c1": "#E7E9ED", "c2": "#B7C9DA", "anim": "drift", "box": null, "sw": 0.07, "upper": false, "dim": true }),
  S("studio-desert-film", "Desert Film", "Bebas Neue", { "group": "cinematic", "c1": "#FFE6C0", "c2": "#E8A86A", "anim": "rise", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-noir-dialogue", "Noir Dialogue", "Poppins", { "group": "cinematic", "c1": "#FFFFFF", "c2": "#FFFFFF", "anim": "none", "box": "#101010", "sw": 0, "upper": false, "dim": false }),
  S("studio-vintage-reel", "Vintage Reel", "Shrikhand", { "group": "cinematic", "c1": "#FBE4B4", "c2": "#ECA85D", "anim": "fade", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-ivory-journal", "Ivory Journal", "Poppins", { "group": "premium", "c1": "#FFF7E8", "c2": "#E3B97B", "anim": "rise", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-emerald-label", "Emerald Label", "Righteous", { "group": "premium", "c1": "#E5FFF1", "c2": "#B6FFB8", "anim": "drift", "box": "#16392D", "sw": 0, "upper": false, "dim": false }),
  S("studio-copper-studio", "Copper Studio", "Bebas Neue", { "group": "premium", "c1": "#FFF1DD", "c2": "#E59B67", "anim": "pulse", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-pearl-script", "Pearl Script", "Pacifico", { "group": "premium", "c1": "#FFF9F2", "c2": "#E8A9B5", "anim": "fade", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-onyx-label", "Onyx Label", "Archivo Black", { "group": "premium", "c1": "#FFFFFF", "c2": "#E5C27B", "anim": "none", "box": "#24221D", "sw": 0, "upper": false, "dim": false }),
  S("studio-retro-diner", "Retro Diner", "Righteous", { "group": "signature", "c1": "#FFF1D6", "c2": "#FF746C", "anim": "bounce", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-candy-letter", "Candy Letter", "Chewy", { "group": "signature", "c1": "#FFFFFF", "c2": "#FF9CCB", "anim": "pulse", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-golden-hour", "Golden Hour", "Pacifico", { "group": "signature", "c1": "#FFF4C9", "c2": "#FFBC5E", "anim": "drift", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-ink-stamp", "Ink Stamp", "Bowlby One", { "group": "signature", "c1": "#F6F0DF", "c2": "#D9F76A", "anim": "slam", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-ocean-glass", "Ocean Glass", "Righteous", { "group": "signature", "c1": "#E7FFFF", "c2": "#63D8DD", "anim": "rise", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-elastic-words", "Elastic Words", "Passion One", { "group": "animated", "c1": "#FFFFFF", "c2": "#C8FF4D", "anim": "bounce", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-impact-drop", "Impact Drop", "Anton", { "group": "animated", "c1": "#FFFFFF", "c2": "#FF725E", "anim": "slam", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-heartbeat", "Heartbeat", "Titan One", { "group": "animated", "c1": "#FFFFFF", "c2": "#FF79AB", "anim": "pulse", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-float-in", "Float In", "Poppins", { "group": "animated", "c1": "#FFFFFF", "c2": "#A8E9D5", "anim": "drift", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-soft-lift", "Soft Lift", "Poppins", { "group": "animated", "c1": "#FFFFFF", "c2": "#F5CB80", "anim": "rise", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-flash-reveal", "Flash Reveal", "Archivo Black", { "group": "animated", "c1": "#FFFFFF", "c2": "#FFDE39", "anim": "reveal", "box": null, "sw": 0.12, "upper": false, "dim": false }),
  S("studio-hindi-cinema", "Hindi Cinema", "Hind", { "group": "hindi", "c1": "#FFF1D6", "c2": "#E7B65B", "anim": "fade", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-hindi-festival", "Hindi Festival", "Hind", { "group": "hindi", "c1": "#FFF5DE", "c2": "#FF8B42", "anim": "bounce", "box": null, "sw": 0.07, "upper": false, "dim": false }),
  S("studio-hindi-headlines", "Hindi Headlines", "Hind", { "group": "hindi", "c1": "#FFFFFF", "c2": "#FFDD50", "anim": "none", "box": "#252525", "sw": 0, "upper": false, "dim": false }),
  S("studio-hindi-mint", "Hindi Mint", "Hind", { "group": "hindi", "c1": "#E8FFF2", "c2": "#67E8A4", "anim": "rise", "box": null, "sw": 0.07, "upper": false, "dim": true }),
  S("studio-hindi-rose", "Hindi Rose", "Hind", { "group": "hindi", "c1": "#FFF1F5", "c2": "#FF8EAE", "anim": "pulse", "box": null, "sw": 0.07, "upper": false, "dim": false }),
];

export const ANIMS = [['pop', 'Word pop'], ['reveal', 'Word by word'], ['zoom', 'Zoom in'], ['slide', 'Slide up'], ['fade', 'Fade in'], ['none', 'None'], ['bounce', 'Elastic bounce'], ['slam', 'Impact drop'], ['pulse', 'Heartbeat'], ['drift', 'Float in'], ['rise', 'Soft lift']];

// Output frames (sizes at 1080 base; "Quality" rescales them)
export const FRAMES = [
  { id: 'orig', name: 'Original', sub: 'Keep source size', w: 0, h: 0 },
  { id: '9x16', name: '9:16', sub: 'Shorts · Reels · TikTok', w: 1080, h: 1920 },
  { id: '1x1', name: '1:1', sub: 'Instagram post', w: 1080, h: 1080 },
  { id: '4x5', name: '4:5', sub: 'Instagram feed', w: 1080, h: 1350 },
  { id: '16x9', name: '16:9', sub: 'YouTube · Landscape', w: 1920, h: 1080 },
];
export const FITS = [['fit', 'Fit (bars)'], ['blur', 'Fit + blur'], ['fill', 'Fill (crop)']];
