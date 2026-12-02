// Shared layout and media-clock animation. Never modifies speech timestamps.
export const clamp01 = n => Math.max(0, Math.min(1, n));
export function captionMotion(anim, elapsed) {
  const p = clamp01(elapsed / (anim === 'fade' ? .18 : .16));
  return { opacity: ['slide','fade','zoom'].includes(anim) ? p : 1,
    dy: anim === 'slide' ? .04 * (1-p) : 0,
    scale: anim === 'zoom' ? .8 + .2*p : 1 };
}
export function wordScale(anim, elapsed, active) {
  if (!active || !['pop','reveal'].includes(anim)) return 1;
  const p = clamp01(elapsed / .22);
  return p < .5 ? .65 + 1.06*p : 1.18 - .36*(p-.5);
}
export function captionLayout(words, st, name, weight, W, H, scale, measure) {
  const px = H*.06*scale/100, lineH = px*1.15;
  const padX = st.box ? px*.3 : 0, padY = st.box ? px*.12 : 0;
  const maxW = W*.88-2*padX, space = measure(' ',name,weight,px);
  const lines = []; let line = {words:[], width:0};
  words.forEach((word,index) => {
    const text = st.upper ? word.t.toUpperCase() : word.t;
    const width = measure(text,name,weight,px);
    if (line.words.length && line.width+space+width > maxW) { lines.push(line); line={words:[],width:0}; }
    const left = line.width+(line.words.length ? space : 0);
    line.words.push({word,index,text,width,left}); line.width=left+width;
  });
  if (line.words.length) lines.push(line);
  const width = Math.max(0,...lines.map(l=>l.width))+2*padX, height=lines.length*lineH+2*padY;
  return {px,lineH,width,height,lines:lines.map((l,i)=>({...l, y:(i-(lines.length-1)/2)*lineH,words:l.words.map(w=>({...w,x:w.left+w.width/2-l.width/2}))}))};
}