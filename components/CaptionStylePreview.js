'use client';
import { useEffect, useRef, useState } from 'react';
import { isPremium, wordArtShapes } from '../lib/premium-motion';
import { captionMotion, individualMotion } from '../lib/caption-render';
export default function CaptionStylePreview({ s, hindi = false, sample }) {
  const ref = useRef(null);
  const [t, setT] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    let raf = 0, t0 = 0, on = false;
    if (typeof IntersectionObserver === "undefined") { setT(1.8); return; }
    const LOOP = 3.4;
    const tick = (now) => { t0 ||= now; setT(((now - t0) / 1000) % LOOP); raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; t0 = 0; raf = requestAnimationFrame(tick); }
      else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
    }, { rootMargin: '60px' });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const words = sample?.trim() ? sample.trim().split(/\s+/) : hindi ? ['\u0905\u092a\u0928\u0940', '\u0915\u0939\u093e\u0928\u0940'] : ['Make', 'it', 'yours'];
  if (isPremium(s.anim)) {
    const active = Math.min(words.length-1,Math.max(0,Math.floor((t-.2)/.5)));
    const age = Math.max(0,t-.2-active*.5);
    return <span ref={ref} style={{display:'inline-flex',flexWrap:'wrap',justifyContent:'center',gap:5,maxWidth:'100%',isolation:'isolate'}}>{words.map((w,i)=>{const width=Math.max(18,w.length*10), shapes=i===active?wordArtShapes({t:w,style:{}},s,age,0,0,width,20,17):[];return <span key={i} style={{position:'relative',display:'inline-block',color:i===active?s.c2:s.c1,transform:`scale(${individualMotion({s:.2+i*.5,e:.7+i*.5},s,t).scale})`}}><svg aria-hidden="true" viewBox={`${-width/2} -10 ${width} 20`} style={{position:'absolute',width:'100%',height:'100%',inset:0,overflow:'visible',zIndex:-1}}>{shapes.map((a,j)=><polygon key={j} points={a.points.map(p=>p.join(',')).join(' ')} fill={a.color} opacity={a.opacity}/>)}</svg>{w}</span>})}</span>;
  }
  const LOOP = 3.4, fade = t > LOOP - .4 ? Math.max(0, (LOOP - t) / .4) : 1;
  const line = captionMotion(s.anim, t);
  const reveal = s.anim === 'reveal';
  return (
    <span ref={ref} style={{ display: 'inline-block', background: s.box || 'transparent', borderRadius: 6, WebkitTextStroke: s.sw ? `${s.sw * 10}px ${s.stroke}` : 0, paintOrder: 'stroke fill', textShadow: s.glow ? `0 0 8px ${s.c2}` : 'none', opacity: (line.opacity ?? 1) * fade, transform: `translate(${(line.dx || 0) * 140}px, ${(line.dy || 0) * 100}px) scale(${line.scale ?? 1})` }}>
      {words.map((w, i) => {
        const last = i === words.length - 1;
        const ws = .2 + i * .5;
        const m = individualMotion({ s: ws, e: ws + .5 }, s, t);
        const shown = !reveal || t >= ws;
        return <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: '100%', transform: `scale(${m.scale ?? 1})`, opacity: shown ? 1 : 0, color: last ? s.c2 : undefined, background: last ? s.hbox : undefined, borderRadius: last && s.hbox ? 6 : undefined, padding: last && s.hbox ? '0 4px' : undefined }}>{w}{last ? '' : ' '}</span>;
      })}
    </span>
  );
}

