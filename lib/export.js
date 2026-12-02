import { FONTS, fontUrl } from './styles';

const rgb = (hex) => { const h = hex.replace('#', ''); return h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2); }; // ASS uses BGR
const tm = (t) => { const cs = Math.round(t * 100); const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100); return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const esc = (t) => t.replace(/[{}\\]/g, '');
const POP = '\\fscx65\\fscy65\\t(0,110,\\fscx118\\fscy118)\\t(110,210,\\fscx100\\fscy100)';
const rr = (w, h, r) => `m ${r} 0 l ${w - r} 0 b ${w} 0 ${w} 0 ${w} ${r} l ${w} ${h - r} b ${w} ${h} ${w} ${h} ${w - r} ${h} l ${r} ${h} b 0 ${h} 0 ${h} 0 ${h - r} l 0 ${r} b 0 0 0 0 ${r} 0`;

// Output size for the chosen frame. quality = short side in px (720 / 1080). "Original" keeps the source size.
export function outSize(frame, quality, vw, vh) {
  if (!frame.w) return { W: even(vw), H: even(vh) };
  const k = quality / Math.min(frame.w, frame.h);
  return { W: even(frame.w * k), H: even(frame.h * k) };
}

export async function ensureFonts(names) {
  if (!document.fonts) return;
  await Promise.all(names.map((n) => document.fonts.load(`${FONTS[n].w} 32px "${n}"`).catch(() => { })));
}

// measure(text, font, weight, px) -> width in px (browser canvas, same fonts as the preview)
export function makeMeasure() {
  const c = document.createElement('canvas').getContext('2d');
  return (text, font, w, px) => { c.font = `${w} ${px}px "${font}", "Hind", sans-serif`; return c.measureText(text).width; };
}

// Same look as the preview: font size = 6% of frame height x scale, same position, stroke, box, glow, animations.
// Lines are wrapped here (same rule as the browser: 88% of the frame width) and every line is placed on its own,
// so line spacing and the box match the preview exactly.
export function buildASS(caps, st, { x, y, scale }, W, H, devanagari, measure) {
  const name = devanagari ? 'Hind' : st.font;
  const F = FONTS[name];
  const px = H * 0.06 * (scale / 100);          // size the preview uses (CSS px)
  const fs = Math.max(8, Math.round(px * F.lh)); // libass size = CSS px * line-height ratio
  const hl = st.c2.toLowerCase() !== st.c1.toLowerCase();
  const bord = st.sw ? Math.max(0.5, (px * st.sw) / 2) : 0;
  const boxed = !!st.box;
  const pop = st.anim === 'pop' || st.anim === 'reveal';
  const px0 = (x / 100) * W, py0 = (y / 100) * H;
  const lineH = px * 1.15, padX = px * 0.3, padY = px * 0.12;
  const maxW = W * 0.88 - (boxed ? padX * 2 : 0);
  const corr = (F.co - F.off) * px;              // CSS vs libass vertical text offset
  const ml = Math.round(W * 0.06);

  let a = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\n`;
  a += 'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n';
  a += `Style: Default,${name},${fs},&H00${rgb(st.c1)},&H00${rgb(st.c1)},&H00${rgb(st.sw ? st.stroke : '#000000')},&H00000000,${F.w >= 700 ? -1 : 0},0,0,0,100,100,0,0,1,${st.sw ? bord.toFixed(2) : 0},0,5,${ml},${ml},20,1\n\n`;
  a += '[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n';

  for (const c of caps) {
    const boundaries = [...new Set([c.start, c.end, ...c.words.flatMap(w => [w.s, w.e])])].sort((a,b) => a-b);
    boundaries.slice(0,-1).forEach((start, k) => {
      const end = boundaries[k+1];
      const i = c.words.findIndex(w => start >= w.s && start < w.e);
      const t0 = tm(start), t1 = tm(end);
      if (t0 === t1) return;
      const list = st.anim === 'reveal' ? c.words.filter(w => start >= w.s) : c.words;
      if (!list.length) return;
      const words = list.map((k) => esc(st.upper ? k.t.toUpperCase() : k.t));

      // greedy line wrapping
      const lines = []; let cur = [];
      words.forEach((_, k) => {
        const trial = [...cur, k];
        if (cur.length && measure(trial.map((j) => words[j]).join(' '), name, F.w, px) > maxW) { lines.push(cur); cur = [k]; } else cur = trial;
      });
      if (cur.length) lines.push(cur);
      const n = lines.length;
      const yOf = (li) => Math.round(py0 + (li - (n - 1) / 2) * lineH + corr);
      const at = (li) => {
        const X = Math.round(px0), Y = yOf(li);
        if (k === 0 && st.anim === 'slide') return `\\an5\\move(${X},${Y + Math.round(H * 0.04)},${X},${Y},0,160)\\fad(120,0)`;
        let t = `\\an5\\pos(${X},${Y})`;
        if (k === 0 && st.anim === 'fade') t += '\\fad(180,0)';
        if (k === 0 && st.anim === 'zoom') t += '\\fad(100,0)\\fscx80\\fscy80\\t(0,160,\\fscx100\\fscy100)';
        return t;
      };

      if (boxed) {
        const widest = Math.max(...lines.map((l) => measure(l.map((j) => words[j]).join(' '), name, F.w, px)));
        const bw = Math.round(Math.min(widest + padX * 2, W * 0.88)), bh = Math.round(n * lineH + padY * 2);
        const bx = Math.round(px0), by = Math.round(py0);
        let box = `\\an5\\pos(${bx},${by})`;
        if (k === 0 && st.anim === 'slide') box = `\\an5\\move(${bx},${by + Math.round(H * 0.04)},${bx},${by},0,160)\\fad(120,0)`;
        if (k === 0 && st.anim === 'fade') box += '\\fad(180,0)';
        if (k === 0 && st.anim === 'zoom') box += '\\fad(100,0)\\fscx80\\fscy80\\t(0,160,\\fscx100\\fscy100)';
        a += `Dialogue: 0,${t0},${t1},Default,,0,0,0,,{${box}\\bord0\\shad0\\1c&H${rgb(st.box)}&\\p1}${rr(bw, bh, Math.round(px * 0.3))}{\\p0}\n`;
      }
      lines.forEach((line, li) => {
        if (st.glow) {
          a += `Dialogue: 1,${t0},${t1},Default,,0,0,0,,{${at(li)}\\1a&HFF&\\3c&H${rgb(st.c2)}&\\3a&H40&\\bord${(px * 0.12).toFixed(1)}\\blur${(px * 0.18).toFixed(1)}}${line.map((j) => words[j]).join(' ')}\n`;
        }
        const txt = line.map((j) => {
          const act = j === i;
          let tag = `\\c&H${rgb(act && hl ? st.c2 : st.c1)}&`;
          tag += st.dim && !act ? '\\1a&H99&' : '\\1a&H00&';
          tag += act && pop ? POP : '\\fscx100\\fscy100';
          return `{${tag}}${words[j]}`;
        }).join(' ');
        a += `Dialogue: 2,${t0},${t1},Default,,0,0,0,,{${at(li)}}${txt}\n`;
      });
    });
  }
  return a;
}

export async function exportVideo({ file, ass, fonts, frame, onProgress }) {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { fetchFile, toBlobURL } = await import('@ffmpeg/util');
  const ff = new FFmpeg();
  ff.on('progress', ({ progress }) => onProgress(Math.min(1, Math.max(0, progress))));
  const base = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
  try {
  await ff.load({
    coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  await ff.createDir('/fonts');
  for (const n of fonts) {
    try { await ff.writeFile(`/fonts/${FONTS[n].file}`, await fetchFile(fontUrl(n))); }
    catch { throw new Error(`Could not load font ${n}. Check internet access and retry export.`); }
  }
  await ff.writeFile('in.mp4', await fetchFile(file));
  await ff.writeFile('cap.ass', ass);

  const { W, H, fit, active } = frame;
  const sub = 'ass=cap.ass:fontsdir=/fonts';
  let args;
  if (!active) {
    args = ['-i', 'in.mp4', '-vf', sub];
  } else if (fit === 'fill') {
    args = ['-i', 'in.mp4', '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,${sub}`];
  } else if (fit === 'blur') {
    const g = `[0:v]split=2[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},scale=iw/8:ih/8,boxblur=3:2,scale=${W}:${H},eq=brightness=-0.12[bg];[b]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,${sub}[v]`;
    args = ['-i', 'in.mp4', '-filter_complex', g, '-map', '[v]', '-map', '0:a?'];
  } else {
    args = ['-i', 'in.mp4', '-vf', `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,${sub}`];
  }
  // CRF 18, audio stream copied untouched
  const exitCode = await ff.exec([...args, '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', 'out.mp4']);
  if (exitCode !== 0) throw new Error('Video encoder failed. Try a shorter H.264/AAC MP4 or lower resolution.');
  const data = await ff.readFile('out.mp4');
  if (!data.length) throw new Error('Video encoder returned an empty file.');
  return new Blob([data], { type: 'video/mp4' });
  } finally { ff.terminate(); }
}
