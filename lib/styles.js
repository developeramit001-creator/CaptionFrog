const G = 'https://raw.githubusercontent.com/google/fonts/main';
const f = (dir, file) => ({ file, url: `${G}/${dir}/${file}` });
export const FONTS = {
  'Bebas Neue': f('ofl/bebasneue', 'BebasNeue-Regular.ttf'),
  Anton: f('ofl/anton', 'Anton-Regular.ttf'),
  'Archivo Black': f('ofl/archivoblack', 'ArchivoBlack-Regular.ttf'),
  'Luckiest Guy': f('ofl/luckiestguy', 'LuckiestGuy-Regular.ttf'),
  Bangers: f('ofl/bangers', 'Bangers-Regular.ttf'),
  'Bowlby One': f('ofl/bowlbyone', 'BowlbyOne-Regular.ttf'),
  Righteous: f('ofl/righteous', 'Righteous-Regular.ttf'),
  Poppins: f('ofl/poppins', 'Poppins-Bold.ttf'),
  Lato: f('ofl/lato', 'Lato-Bold.ttf'),
  Pacifico: f('ofl/pacifico', 'Pacifico-Regular.ttf'),
  Hind: f('ofl/hind', 'Hind-Bold.ttf'),
};
// anim: pop | reveal | slide | fade | none.  sw = stroke width (fraction of font size).  box = line background colour
const S = (id, name, font, o) => ({ id, name, font, bold: false, upper: false, c1: '#FFFFFF', c2: '#FFD300', stroke: '#000000', sw: 0.12, box: null, anim: 'pop', ...o });
export const STYLES = [
  S('bebas', 'Bebas Pop', 'Bebas Neue', { upper: true, sw: 0.14 }),
  S('hormozi', 'Hormozi', 'Anton', { upper: true, c2: '#38F26B', sw: 0.16 }),
  S('pink', 'Pink Box', 'Lato', { bold: true, sw: 0, box: '#FF0079', anim: 'slide' }),
  S('luck', 'Luckiest', 'Luckiest Guy', { upper: true, c2: '#FF4D4D', sw: 0.18, anim: 'reveal' }),
  S('bang', 'Comic', 'Bangers', { upper: true, c2: '#00E5FF', sw: 0.16 }),
  S('arch', 'Heavy', 'Archivo Black', { c2: '#FFE600', sw: 0.12, anim: 'reveal' }),
  S('neon', 'Neon', 'Poppins', { bold: true, upper: true, c2: '#FF2BD6', stroke: '#2a003a', sw: 0.06, glow: true, anim: 'fade' }),
  S('bowl', 'Bold Pop', 'Bowlby One', { c2: '#8B5CFF', sw: 0.12 }),
  S('right', 'Techno', 'Righteous', { c2: '#00FFA3', sw: 0.1, anim: 'slide' }),
  S('script', 'Script', 'Pacifico', { c2: '#FFB347', anim: 'fade' }),
  S('dark', 'Dark Box', 'Lato', { bold: true, sw: 0, box: '#181818', anim: 'slide' }),
  S('clean', 'Clean', 'Poppins', { bold: true, sw: 0.1, anim: 'none' }),
];
