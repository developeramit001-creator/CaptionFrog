import { FONTS } from './styles';

const rgb = (hex) => { const h = hex.replace('#', ''); return h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2); }; // ASS uses BGR
const tm = (t) => { const cs = Math.round(t * 100); const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100); return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };

// Same layout rules as the preview: font size = 6% of video height x scale
export function buildASS(caps, st, { x, y, scale }, W, H, devanagari) {
  const font = devanagari ? 'Hind' : st.font;
  const bold = devanagari || st.bold ? -1 : 0;
  const fs = Math.round(H * 0.06 * (scale / 100));
  const boxed = !!st.box;
  const outline = boxed ? Math.round(fs * 0.22) : Math.max(0, Math.round((fs * st.sw) / 2));
  const oc = boxed ? rgb(st.box) : rgb(st.stroke);
  let a = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 0\n\n[V4+ Styles]\n`;
  a += 'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n';
  a += `Style: Default,${font},${fs},&H00${rgb(st.c1)},&H00${rgb(st.c1)},&H00${oc},&H00000000,${bold},0,0,0,100,100,0,0,${boxed ? 3 : 1},${outline},${boxed ? 0 : 1},5,${Math.round(W * 0.06)},${Math.round(W * 0.06)},20,1\n\n`;
  a += '[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n';
  const px = Math.round((x / 100) * W), py = Math.round((y / 100) * H);
  for (const c of caps) {
    c.words.forEach((w, i) => {
      const end = i < c.words.length - 1 ? c.words[i + 1].s : c.end;
      const pop = st.anim === 'pop' || st.anim === 'reveal' ? '{\\fscx65\\fscy65\\t(0,110,\\fscx118\\fscy118)\\t(110,210,\\fscx100\\fscy100)}' : '';
      const list = st.anim === 'reveal' ? c.words.slice(0, i + 1) : c.words;
      const txt = list.map((k, j) => {
        const t = st.upper ? k.t.toUpperCase() : k.t;
        if (j !== i) return t;
        return (boxed ? '' : `{\\c&H${rgb(st.c2)}&}`) + pop + t + `{\\fscx100\\fscy100\\c&H${rgb(st.c1)}&}`;
      }).join(' ');
      let pos = `{\\an5\\pos(${px},${py})}`;
      if (i === 0 && st.anim === 'slide') pos = `{\\an5\\move(${px},${py + Math.round(H * 0.04)},${px},${py},0,160)\\fad(120,0)}`;
      if (i === 0 && st.anim === 'fade') pos = `{\\an5\\pos(${px},${py})\\fad(180,0)}`;
      a += `Dialogue: 0,${tm(w.s)},${tm(Math.max(end, w.s + 0.05))},Default,,0,0,0,,${pos}${txt}\n`;
    });
  }
  return a;
}

export async function exportVideo({ file, ass, fonts, onProgress }) {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { fetchFile, toBlobURL } = await import('@ffmpeg/util');
  const ff = new FFmpeg();
  ff.on('progress', ({ progress }) => onProgress(Math.min(1, Math.max(0, progress))));
  const base = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
  await ff.load({
    coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  await ff.createDir('/fonts');
  for (const name of fonts) {
    try { await ff.writeFile(`/fonts/${FONTS[name].file}`, await fetchFile(FONTS[name].url)); }
    catch { console.warn('font failed', name); }
  }
  await ff.writeFile('in.mp4', await fetchFile(file));
  await ff.writeFile('cap.ass', ass);
  // CRF 18, original resolution + fps, audio stream copied untouched
  await ff.exec(['-i', 'in.mp4', '-vf', 'ass=cap.ass:fontsdir=/fonts', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', 'out.mp4']);
  const data = await ff.readFile('out.mp4');
  ff.terminate();
  return new Blob([data.buffer], { type: 'video/mp4' });
}
