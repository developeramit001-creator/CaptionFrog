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
  '&family=Inter:wght@400;500;600&family=Sora:wght@600;700&display=swap';

// anim: none | pop | reveal | slide | fade | zoom     sw: stroke width (fraction of font size)
// box: line background colour or null                 dim: fade the words that are not being spoken
const S = (id, name, font, o) => ({ id, name, font, upper: false, c1: '#FFFFFF', c2: '#FFD300', stroke: '#000000', sw: 0.12, box: null, anim: 'pop', dim: false, glow: false, ...o });
export const STYLES = [
  S('bebas', 'Bebas Pop', 'Bebas Neue', { upper: true, sw: 0.14 }),
  S('hormozi', 'Hormozi', 'Anton', { upper: true, c2: '#38F26B', sw: 0.16 }),
  S('mrbeast', 'Viral', 'Passion One', { upper: true, c2: '#FFE600', sw: 0.2 }),
  S('pink', 'Pink Box', 'Poppins', { sw: 0, box: '#FF0079', anim: 'slide' }),
  S('whitebox', 'White Box', 'Poppins', { c1: '#111111', c2: '#FF0079', sw: 0, box: '#FFFFFF', anim: 'slide' }),
  S('dark', 'Dark Box', 'Poppins', { c2: '#FFD300', sw: 0, box: '#111111', anim: 'zoom' }),
  S('luck', 'Luckiest', 'Luckiest Guy', { upper: true, c2: '#FF4D4D', sw: 0.18, anim: 'reveal' }),
  S('comic', 'Comic', 'Bangers', { upper: true, c2: '#00E5FF', sw: 0.16 }),
  S('heavy', 'Heavy', 'Archivo Black', { c2: '#FFE600', sw: 0.12, anim: 'reveal' }),
  S('titan', 'Titan', 'Titan One', { c2: '#FF3D81', sw: 0.14 }),
  S('paytone', 'Sunset', 'Paytone One', { c2: '#FF7A00', sw: 0.14, anim: 'zoom' }),
  S('neon', 'Neon', 'Poppins', { upper: true, c2: '#FF2BD6', stroke: '#2a003a', sw: 0.06, glow: true, anim: 'fade' }),
  S('cyber', 'Cyber', 'Righteous', { upper: true, c2: '#00FFA3', stroke: '#001a12', sw: 0.1, glow: true, anim: 'slide' }),
  S('bold', 'Bold Pop', 'Bowlby One', { c2: '#8B5CFF', sw: 0.12 }),
  S('gold', 'Gold', 'Shrikhand', { c1: '#FFF1C2', c2: '#FFB300', stroke: '#5a2d00', sw: 0.1, anim: 'zoom' }),
  S('script', 'Script', 'Pacifico', { c2: '#FFB347', anim: 'fade' }),
  S('marker', 'Marker', 'Permanent Marker', { c2: '#FFE600', sw: 0.1, anim: 'reveal' }),
  S('chewy', 'Chewy', 'Chewy', { c2: '#7CFF6B', sw: 0.14 }),
  S('karaoke', 'Karaoke', 'Poppins', { c2: '#FFD300', sw: 0.08, dim: true, anim: 'none' }),
  S('russo', 'Minimal', 'Russo One', { upper: true, c2: '#4DA3FF', sw: 0.08, dim: true, anim: 'fade' }),
  S('clean', 'Clean', 'Poppins', { sw: 0.1, anim: 'none' }),
];

export const ANIMS = [['pop', 'Word pop'], ['reveal', 'Word by word'], ['zoom', 'Zoom in'], ['slide', 'Slide up'], ['fade', 'Fade in'], ['none', 'None']];

// Output frames (sizes at 1080 base; "Quality" rescales them)
export const FRAMES = [
  { id: 'orig', name: 'Original', sub: 'Keep source size', w: 0, h: 0 },
  { id: '9x16', name: '9:16', sub: 'Shorts · Reels · TikTok', w: 1080, h: 1920 },
  { id: '1x1', name: '1:1', sub: 'Instagram post', w: 1080, h: 1080 },
  { id: '4x5', name: '4:5', sub: 'Instagram feed', w: 1080, h: 1350 },
  { id: '16x9', name: '16:9', sub: 'YouTube · Landscape', w: 1920, h: 1080 },
];
export const FITS = [['fit', 'Fit (bars)'], ['blur', 'Fit + blur'], ['fill', 'Fill (crop)']];
