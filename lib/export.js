import { artworkForLayout, isPremium } from './premium-motion';
import { positionAt, positionCuts, widthAt } from './position-timeline';
import { FONTS, assName, fontUrl } from './styles';
import { captionLayout, captionMotion, wordScale, WORD_MOTIONS, lineMotionDuration, wordMotionDuration, styleAt, individualMotion, wordDecoration, wordFx } from './caption-render';

const rgb = (hex) => { const h = hex.replace('#', ''); return h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2); }; // ASS uses BGR
const tm = (t) => { const cs = Math.round(t * 100); const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100); return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const esc = (t) => t.replace(/[{}\\]/g, '');
const fxTags = (w, st, px) => { const fx = wordFx(w, st); return `\\i${fx.italic ? 1 : 0}\\u${fx.underline ? 1 : 0}\\s${fx.strike ? 1 : 0}\\fsp${(px * fx.spacing / 100).toFixed(2)}`; };
const rr = (w, h, r) => `m ${r} 0 l ${w - r} 0 b ${w} 0 ${w} 0 ${w} ${r} l ${w} ${h - r} b ${w} ${h} ${w} ${h} ${w - r} ${h} l ${r} ${h} b 0 ${h} 0 ${h} 0 ${h - r} l 0 ${r} b 0 0 0 0 ${r} 0`;

// Original retains source short side; selected frame keeps its aspect ratio.
export function outSize(frame, quality, vw, vh) {
  const w = frame.w || vw, h = frame.h || vh;
  const k = (quality === 'original' ? Math.min(vw, vh) : Number(quality)) / Math.min(w, h);
  return { W: even(w * k), H: even(h * k) };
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
export function buildASS(caps, st, { x, y, scale, ranges, w, r: tilt }, W, H, devanagari, measure) {
  const name = devanagari && !FONTS[st.font].dev ? 'Hind' : st.font;
  const F = FONTS[name];
  const px = H * 0.06 * (scale / 100);          // size the preview uses (CSS px)
  const fs = Math.max(8, Math.round(px * F.lh)); // libass size = CSS px * line-height ratio
  const hl = st.c2.toLowerCase() !== st.c1.toLowerCase();
  const bord = st.sw ? Math.max(0.5, (px * st.sw) / 2) : 0;
  const boxed = !!st.box;
  const globalStyle = st;
  const base = { x, y, ranges, w };
  const turn = (ev, X, Y) => tilt ? ev.replace(/(Dialogue: [^\n]*?,,0,0,0,,\{)(?![^\n]*\\org\()/g, `$1\\org(${Math.round(X)},${Math.round(Y)})\\frz(${-tilt})`) : ev;
  const corr = (F.co - F.off) * px;              // CSS vs libass vertical text offset
  const ml = Math.round(W * 0.06);

  let a = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\n`;
  a += 'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n';
  a += `Style: Default,${assName(name)},${fs},&H00${rgb(st.c1)},&H00${rgb(st.c1)},&H00${rgb(st.sw ? st.stroke : '#000000')},&H00000000,${F.w >= 700 ? -1 : 0},0,0,0,100,100,0,0,1,${st.sw ? bord.toFixed(2) : 0},0,5,${ml},${ml},20,1\n\n`;
  a += '[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n';

  for (const c of caps) {
    const cuts = new Set([c.start, c.end, ...c.words.flatMap(w => [w.s, w.e]), ...positionCuts(base, c.start, c.end)]);
    // Sample only animated intervals; all original word boundaries remain intact.
    const sample = (start, length) => { for (let j = 1; j * 0.02 < length; j++) if (start + j * .02 < c.end) cuts.add(start + j * .02); if (start + length < c.end) cuts.add(start + length); };
    if (lineMotionDuration(st.anim)) sample(c.start, lineMotionDuration(st.anim));
    c.words.forEach(w => { if (w.style?.animation || w.style?.emoji || st.emoji || WORD_MOTIONS.includes(st.anim) || isPremium(st.anim) || isPremium(st.graphicAnim) || (ranges || []).some(r => r.style?.anim)) sample(w.s, Math.min(.55, w.e - w.s)); }); if ((ranges || []).some(r => r.style?.anim)) sample(c.start, .55);
    const boundaries = [...cuts].filter(t => t >= c.start && t <= c.end).sort((a, b) => a - b);

    boundaries.slice(0, -1).forEach((start, k) => {
      const end = boundaries[k + 1], t0 = tm(start), t1 = tm(end); if (t0 === t1) return;
      const st = styleAt(globalStyle, base, start); const name = devanagari && !FONTS[st.font].dev ? 'Hind' : st.font; const F = FONTS[name]; const localScale = scale * (st.rangeSize || 100) / 100; const px = H * .06 * localScale / 100; const hl = st.c2.toLowerCase() !== st.c1.toLowerCase(); const boxed = !!st.box;
      const list = st.anim === 'reveal' ? c.words.filter(w => start >= w.s) : c.words;
      if (!list.length) return;
      const layout = captionLayout(list, { ...st, boxW: widthAt(base, start) }, name, F.w, W, H, localScale, measure);
      const motion = captionMotion(st.anim, start - c.start);
      const point = positionAt(base, start); const X = point.x * W / 100 + (motion.dx || 0) * W, Y = point.y * H / 100 + motion.dy * H;
      const alpha = (opacity) => Math.round(255 * (1 - opacity)).toString(16).padStart(2, '0');
      const from = a.length;
      const pos = (x, y) => `\\an5\\pos(${Math.round(x)},${Math.round(y)})`;
      if (boxed) {
        const bw = Math.round(layout.width * motion.scale), bh = Math.round(layout.height * motion.scale);
        a += `Dialogue: 0,${t0},${t1},Default,,0,0,0,,{${pos(X, Y)}\\bord0\\shad0\\1a&H${alpha(motion.opacity)}&\\1c&H${rgb(st.box)}&\\p1}${rr(bw, bh, Math.min(Math.round(px * .3 * motion.scale), Math.floor(Math.min(bw, bh) / 2)))}{\\p0}\n`;
      }
      for (const shape of artworkForLayout(layout, st, start, W > H)) {
        const points = shape.points.map(([x, y]) => `${Math.round(X + x * motion.scale)} ${Math.round(Y + y * motion.scale)}`);
        a += `Dialogue: 0,${t0},${t1},Default,,0,0,0,,{\\an7\\pos(0,0)\\bord0\\shad0\\1c&H${rgb(shape.color)}&\\1a&H${alpha(shape.opacity * motion.opacity)}&\\p1}m ${points[0]} l ${points.slice(1).join(' ')}{\\p0}\n`;
      }
      layout.lines.forEach(line => line.words.forEach(item => {
        const w = item.word, active = start >= w.s && start < w.e;
        const wm = individualMotion(w, st, start), d = wordDecoration(w, item.px, st, active); const z = Math.round(100 * motion.scale * wm.scale);
        const before = a.length;
        const at = pos(X + (item.x + wm.dx * item.px) * motion.scale, Y + (line.y + (wm.dy || 0) * item.px + (FONTS[item.font].co - FONTS[item.font].off) * item.px) * motion.scale) + `\\fn${assName(item.font)}\\fs${Math.max(8, Math.round(item.px * FONTS[item.font].lh))}\\b${item.weight >= 700 ? 1 : 0}\\bord${st.sw ? item.px * st.sw / 2 : 0}\\3c&H${rgb(st.stroke || "#000000")}&\\fscx${Math.max(1, Math.round(z * (w.style?.wordWidth ?? 100) / 100))}\\fscy${z}${fxTags(w, st, item.px)}`;
        const opacity = wm.opacity * motion.opacity * (st.dim && !active ? .6 : 1);
        const text = esc(item.text);
        if (d.background !== 'transparent' || d.border) { const bw = Math.round((item.width + 2 * d.extra) * z / 100), bh = Math.round((item.px * 1.15 + 2 * (d.padding + d.border)) * z / 100); const r = Math.min(Math.round(d.radius * z / 100), Math.floor(Math.min(bw, bh) / 2)); const bg = d.background === 'transparent' ? '#000000' : d.background; a += `Dialogue: 1,${t0},${t1},Default,,0,0,0,,{${pos(X + (item.x + wm.dx * item.px) * motion.scale, Y + line.y * motion.scale)}\\bord${d.border * z / 100}\\shad0\\1c&H${rgb(bg)}&\\1a&H${d.background === 'transparent' ? 'FF' : alpha(opacity)}&\\3c&H${rgb(d.borderColor)}&\\3a&H${alpha(opacity)}&\\p1}${rr(bw, bh, r)}{\\p0}\n`; }
        if (st.glow && (st.glowStrength ?? 100) > 0) a += `Dialogue: 1,${t0},${t1},Default,,0,0,0,,{${at}\\1a&HFF&\\3c&H${rgb(st.c2)}&\\3a&H${alpha(opacity * .75)}&\\bord${(px * .12 * (st.glowStrength ?? 100) / 100).toFixed(1)}\\blur${(px * .18 * (st.glowStrength ?? 100) / 100).toFixed(1)}}${text}\n`;
        a += `Dialogue: 2,${t0},${t1},Default,,0,0,0,,{${at}\\c&H${rgb(/^#[0-9a-f]{6}$/i.test(w.style?.color || '') ? w.style.color : (active && hl ? st.c2 : st.c1))}&\\1a&H${alpha(opacity)}&\\3a&H${alpha(opacity)}&\\xshad0\\yshad${(px * (w.style?.shadow ?? st.shadow ?? 0)).toFixed(2)}\\4a&H${alpha(opacity * .6)}&}${text}\n`;
        // A rotated word turns about its own centre, which first follows the caption's rotation.
        const own = Number(w.style?.rotate) || 0;
        if (own) {
          const cx = X + (item.x + wm.dx * item.px) * motion.scale, cy = Y + line.y * motion.scale, t = (tilt || 0) * Math.PI / 180;
          const nx = X + (cx - X) * Math.cos(t) - (cy - Y) * Math.sin(t), ny = Y + (cx - X) * Math.sin(t) + (cy - Y) * Math.cos(t);
          a = a.slice(0, before) + a.slice(before).replace(/\\pos\((-?\d+),(-?\d+)\)/g, (m, px0, py0) => `\\pos(${Math.round(nx + Number(px0) - cx)},${Math.round(ny + Number(py0) - cy)})\\org(${Math.round(nx)},${Math.round(ny)})\\frz(${-((tilt || 0) + own)})`);
        }
      }));
      a = a.slice(0, from) + turn(a.slice(from), X, Y);
    });
  }
  return a;
}

export async function exportVideo({ file, ass, fonts, frame, onProgress, onStage, signal }) {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { fetchFile, toBlobURL } = await import('@ffmpeg/util');
  signal?.throwIfAborted();
  const ff = new FFmpeg();
  let terminated = false;
  const terminate = () => { if (!terminated) { terminated = true; ff.terminate(); } };
  const check = () => signal?.throwIfAborted();
  signal?.addEventListener('abort', terminate, { once: true });
  ff.on('progress', ({ progress }) => onProgress(Math.min(1, Math.max(0, progress))));
  const base = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
  try {
    onStage?.('Loading video engine…');
    const coreURL = await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript');
    try {
      check();
      const wasmURL = await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm');
      try { check(); await ff.load({ coreURL, wasmURL }); }
      finally { URL.revokeObjectURL(wasmURL); }
    } finally { URL.revokeObjectURL(coreURL); }
    check();
    onStage?.('Preparing video and fonts…');
    await ff.createDir('/fonts');
    for (const n of fonts) {
      try { const bytes = await fetchFile(fontUrl(n)); check(); await ff.writeFile(`/fonts/${FONTS[n].file}`, bytes); }
      catch { check(); throw new Error(`Could not load font ${n}. Check internet access and retry export.`); }
    }
    const input = await fetchFile(file); check(); await ff.writeFile('in.mp4', input);
    await ff.writeFile('cap.ass', ass);

    const { W, H, fit, active, rotate } = frame;
    // Turn the picture first, so framing and captions are applied to the upright result.
    const turn = { 90: 'transpose=1,', 180: 'hflip,vflip,', 270: 'transpose=2,' }[rotate] || '';
    const sub = 'ass=cap.ass:fontsdir=/fonts';
    let args;
    if (!active) {
      args = ['-i', 'in.mp4', '-vf', `${turn}scale=${W}:${H},setsar=1,${sub}`];
    } else if (fit === 'fill') {
      args = ['-i', 'in.mp4', '-vf', `${turn}scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,${sub}`];
    } else if (fit === 'blur') {
      const g = `[0:v]${turn}split=2[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},scale=iw/8:ih/8,boxblur=3:2,scale=${W}:${H},eq=brightness=-0.12[bg];[b]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,${sub}[v]`;
      args = ['-i', 'in.mp4', '-filter_complex', g, '-map', '[v]', '-map', '0:a?'];
    } else {
      args = ['-i', 'in.mp4', '-vf', `${turn}scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,${sub}`];
    }
    // Preserve all input audio tracks (optional for silent videos).
    if (!args.includes('-map')) args.push('-map', '0:v:0', '-map', '0:a?');
    // CRF 18, audio stream copied untouched when compatible.
    onStage?.('Rendering video… keep this tab open');
    check();
    const videoArgs = [...args, '-c:v', 'libx264', '-crf', '18', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'];
    let audioMuxError = false;
    const onLog = ({ message }) => { if (/could not find tag for codec|codec not currently supported in container|audio.*not supported|unsupported.*audio/i.test(message)) audioMuxError = true; };
    ff.on('log', onLog);
    let exitCode;
    try {
      exitCode = await ff.exec([...videoArgs, '-c:a', 'copy', '-movflags', '+faststart', 'out.mp4']);
      check();
      if (exitCode !== 0 && audioMuxError) {
        onStage?.('Converting audio for MP4 compatibility…');
        onProgress(0);
        exitCode = await ff.exec(['-y', ...videoArgs, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'out.mp4']);
        check();
      }
    } finally { ff.off('log', onLog); }
    if (exitCode !== 0) throw new Error('Video encoder failed. Try a shorter H.264/AAC MP4 or lower resolution.');
    onStage?.('Preparing download…');
    const data = await ff.readFile('out.mp4');
    check();
    if (!data.length) throw new Error('Video encoder returned an empty file.');
    return new Blob([data], { type: 'video/mp4' });
  } finally { signal?.removeEventListener('abort', terminate); terminate(); }
}
