// Shared deterministic vector artwork, in caption-local pixels. No DOM or network dependencies.
import { EMOJI_ART, NEW_EMOJI_META, NEW_EMOJI_GROUPS } from './emoji-art';
export const PREMIUM = [
['Frog Pop','Lilita One','#A6FF3D','#4D9A00'],['Neon Ripple','Bungee','#FF5CF0','#8A5CFF'],['Banner Slam','Anton','#FFD23F','#FF7AA8'],['Paper Cutout','Bungee','#FFD23F','#5FE0FF'],['Bloom Burst','Righteous','#7FE7FF','#B58AFF'],['Half Wash','Anton','#FF3D8B','#6A2CFF'],['Sticker Portal','Lilita One','#DFFF36','#FF4FA0'],['Comic Split','Bungee','#FFE33D','#FF76AD'],['Liquid Ribbon','Righteous','#66F8FF','#E9A2FF'],['Magazine Flip','Anton','#FFF3DF','#FF754A'],['Glass Signal','Poppins','#A9E6FF','#8B9CFF'],['Inflatable Orbit','Lilita One','#FF9CDB','#CFFF55'],['Cinema Aperture','Poppins','#FFD899','#B7D7FF'],['Marker Studio','Poppins','#CAFF73','#74D8FF'],['Prism Shutter','Righteous','#74FAFF','#E779FF'],['Graffiti Riot','Anton','#D5FF36','#FF527F'],['Hologram Deck','Poppins','#7DF8E9','#A594FF'],['Cinema Letterbox','Poppins','#FFDA99','#B7D7FF'],['Pop Art Panels','Bungee','#FFE34D','#FF65A8'],['Liquid Ink','Lilita One','#B4FF74','#64DFFF'],['Signal Story','Poppins','#76E8C4','#EAFAFF'],['Candy Machine','Lilita One','#FF8BDB','#B9FF55'],['Editorial Fold','Anton','#FFF1D9','#FF8257'],['Aurora Lens','Righteous','#A9A5FF','#75FFDA'],
['Sunburst Pop','Luckiest Guy','#FFE14D','#FF7A2F'],['Bubble Pop','Titan One','#8FF0FF','#FF8AE6'],['Neon Underline','Poppins','#58FFB5','#4D7CFF'],['Tape Label','Permanent Marker','#FFF1A8','#FF6B6B'],['Confetti Burst','Paytone One','#FF9CF2','#FFE45E'],['Lightning Strike','Russo One','#FFF35C','#6C7BFF'],['Ribbon Banner','Bowlby One','#FFD36B','#FF5E7E'],['Spotlight Stage','Archivo Black','#CFE8FF','#8EC5FF'],
['Glitch Slice','Bebas Neue','#5CFFF0','#FF4DA6'],['Wave Splash','Chewy','#6FE3FF','#2F7BFF'],['Heartbeat Glow','Pacifico','#FFB3D1','#FF4D88'],['Retro Stripes','Bangers','#FFE066','#FF6F3C'],['Sticker Burst','Lilita One','#D6FF5C','#FF5CA8'],['Brush Swipe','Passion One','#FFE66B','#FF4F6D'],['Cyber Frame','Russo One','#6CFFD9','#B45CFF'],['Gold Plate','Shrikhand','#FFE9A8','#E0A93B']];
export const PREMIUM_LIGHT=[0,2,3,9,21,22];
export const PREMIUM_GLOW=[1,4,23,26,34,38];
export const premiumId = i => `pm-${i}`;
export const premiumIndex = id => typeof id === 'string' && /^pm-(?:[0-9]|[12][0-9]|3[0-9])$/.test(id) && Number(id.slice(3)) < PREMIUM.length ? Number(id.slice(3)) : -1;
export const isPremium = id => premiumIndex(id) >= 0;
export const premiumForWord = (w, st) => w.style?.animation || st.anim;
const clamp = n => Math.max(0,Math.min(1,n));
const hexOr = (v,d) => typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
export function premiumWord(id, elapsed, active) { const i=premiumIndex(id); if(i<0||!active)return {scale:1,opacity:1,dx:0,dy:0}; const p=clamp(elapsed/.32), k=1-(1-p)**3; const soft=[10,12,13,16,17,20,22,23,26,31,38,39].includes(i); return {scale:1+(soft?.06:.22)*Math.sin(Math.PI*p),opacity:1,dx:0,dy:(soft?.08:.25)*(1-k)}; }
export function premiumArt(id, age, x,y,w,h,px,wide=false,opts={}) {
 const i=premiumIndex(id); if(i<0)return []; const a=hexOr(opts.a,PREMIUM[i][2]), b=hexOr(opts.b,PREMIUM[i][3]), p=clamp(age/.42), k=1-(1-p)**3, f=1-p, u=px, result=[];
 const poly=(pts,color,opacity=1)=>{if(opacity>0)result.push({points:pts.map(([a,b])=>[x+a,y+b]),color,opacity:clamp(opacity)});};
 const rect=(cx,cy,ww,hh,c,o=1,skew=0)=>poly([[cx-ww/2+skew,cy-hh/2],[cx+ww/2+skew,cy-hh/2],[cx+ww/2-skew,cy+hh/2],[cx-ww/2-skew,cy+hh/2]],c,o);
 const oval=(cx,cy,rx,ry,c,o=1)=>poly(Array.from({length:24},(_,j)=>[cx+rx*Math.cos(j*Math.PI/12),cy+ry*Math.sin(j*Math.PI/12)]),c,o);
 const star=(cx,cy,r,c,o=1,n=5)=>poly(Array.from({length:n*2},(_,j)=>{let t=j*Math.PI/n,rr=j%2?r*.4:r;return[cx+rr*Math.cos(t),cy+rr*Math.sin(t)]}),c,o);
 const rail=(c=a)=>rect(0,h*.65,w*k,u*.09,c,.95);
 const plate=(c='#171126',o=.9)=>rect(0,0,w+u*.45,h+u*.25,c,o);
 const bits=(n=5)=>{for(let j=0;j<n;j++){let t=j*6.283/n+age*2;star(Math.cos(t)*(w*.5+u*(.3+k*.6)),Math.sin(t)*u*(.7+k*.5),u*.13,j%2?a:b,f*.85,4)}};
 switch(i){
 case 0:oval(0,0,w*.58+u*.15,h*.68,b,.9);oval(0,-u*.06,w*.58+u*.15,h*.62,a);for(const d of [-1,1]){oval(d*w*.22,-h*.7,u*.15,u*.15,'#FFFFFF');oval(d*w*.22+u*.04,-h*.7,u*.06,u*.07,'#152B08')}bits();break;
 case 1:oval(0,0,w*.65+u*k,h*.8+u*k,b,f*.3);oval(0,0,w*.58,h*.65,a,.25);plate('#1A0B3A',.82);bits(4);break;
 case 2:rect(0,u*.1,(w+u*.7)*k,h*1.35,b,.9,u*.18);rect(0,0,(w+u*.7)*k,h*1.15,a,.95,u*.18);break;
 case 3:rect(u*.09,u*.12,w+u*.4,h*1.15,'#15101F');rect(0,0,w+u*.4,h*1.12,a,1,u*.08);rect(-w*.4,-h*.55,u*.45,u*.15,'#FFFFFF',.8,u*.08);bits(7);break;
 case 4:for(let j=3;j>0;j--)oval(0,0,w*.5+u*j*.22*k,h*.5+u*j*.22*k,a,f*.12);bits(7);break;
 case 5:oval(0,h*.65,w*.9+u,h*1.6*k,b,.65);oval(0,h*.8,w*.8+u*.4,h*1.2*k,a,.5);bits(3);break;
 case 6:oval(0,0,w*.62+u*k,h*.85+u*k,a,f*.5);oval(0,0,w*.57,h*.7,'#21143C');bits(8);break;
 case 7:rect(0,0,w+u*.6,h*1.35,b,.85,u*.25);star(0,0,Math.max(w*.58,h*.85),a,.9,8);plate('#21142C',.85);break;
 case 8:rect(0,u*.35,w+u*.8,h*.55,b,.7,u*.3);rect(0,-u*.25,(w+u*.7)*k,h*.65,a,.6,-u*.3);rail();break;
 case 9:rect(u*.12,u*.12,w+u*.5,h*1.2,b,.8);rect(0,0,w+u*.4,h*1.1,a,1,u*.08);rect(-w*.4,-h*.55,u*.35,u*.12,'#FFFFFF',.8);break;
 case 10:plate('#142B43',.72);rect(0,-h*.62,w+u*.4,u*.035,a,.85);rect((k-.5)*w,0,u*.12,h,b,f*.35);rail();break;
 case 11:oval(0,0,w*.6,h*.8,'#3A236B',.95);for(let j=0;j<5;j++){let t=j*1.26+age*2;oval(Math.cos(t)*(w*.6+u*.2),Math.sin(t)*h*.8,u*.15,u*.15,j%2?a:b,.9)}break;
 case 12:plate('#101923',.65);rect(0,-h*.7,w*k,u*.035,a,.8);rail(b);break;
 case 13:rect(0,h*.42,w*k,u*.28,a,.65,u*.1);rect(-w*.55,0,u*.05,h,b,.9);rect(w*.55,0,u*.05,h,b,.9);break;
 case 14:for(let j=0;j<5;j++)rect((j-2)*w/5,0,w/5*k+u*.04,h*1.35,j%2?a:b,.55,u*.18);rail();break;
 case 15:for(let j=0;j<6;j++)star(Math.cos(j)*w*.48,Math.sin(j)*h*.55,u*(.3+k*.2),j%2?a:b,.7,6);plate('#17202A',.88);bits(6);break;
 case 16:rect(u*.14,-u*.15,w+u*.5,h*1.2,b,.35);plate('#102C40',.85);rect((k-.5)*w,0,u*.05,h*1.2,a,.8);rail();break;
 case 17:rect(0,-h*.7,w+u*.7,u*.18,'#101015',.9);rect(0,h*.7,w+u*.7,u*.18,'#101015',.9);rail(a);break;
 case 18:rect(-w*.25,0,w*.65,h*1.4,a,.85,u*.15);rect(w*.25,0,w*.65,h*1.4,b,.85,-u*.15);plate('#25142B',.88);bits(4);break;
 case 19:for(let j=0;j<5;j++)oval((j-2)*w*.22,Math.sin(j+age*3)*u*.25,w*.25,h*.65,j%2?a:b,.5);plate('#17352B',.8);break;
 case 20:plate('#102C35',.88);rect(-w*.58,0,u*.12,h,a);rail();break;
 case 21:oval(0,0,w*.62,h*.75,b,.85);oval(0,-u*.06,w*.58,h*.65,a,.8);bits(6);break;
 case 22:rect(0,u*.1,w+u*.5,h*1.25,b,.8,u*.12);rect(0,0,w+u*.4,h*1.1,a,.95);poly([[w*.35,-h*.55],[w*.55,-h*.55],[w*.55,-h*.25]],b);break;
 case 23:oval(0,0,w*.65+u*k,h*.9+u*k,b,f*.25);rect(0,h*.45,w+u*.4,u*.22,a,.5,u*.2);rail(b);break;
 case 24:for(let j=0;j<12;j++){const t=j*Math.PI/6+age*.6,Rx=w*.72+u*(.2+k*.5),Ry=h*.95+u*.2;poly([[0,0],[Rx*Math.cos(t-.13),Ry*Math.sin(t-.13)],[Rx*Math.cos(t+.13),Ry*Math.sin(t+.13)]],j%2?a:b,.38*(.4+.6*k))}plate('#2A1204',.82);bits(5);break;
 case 25:for(let j=0;j<7;j++){const r=u*(.1+.05*(j%3));oval(Math.cos(j*1.7)*w*.5,h*.45-k*u*(.25+j*.1)-(j%3)*u*.05,r,r,j%2?a:b,f*.7+.25)}plate('#0F2A44',.8);break;
 case 26:plate('#0B1A2B',.72);rect(0,h*.62,w*k,u*.2,a,.18);rect(0,h*.62,w*k,u*.07,a,.95);oval((k-.5)*w,h*.62,u*.1,u*.1,'#FFFFFF',.95);bits(3);break;
 case 27:rect(u*.07,u*.1,w+u*.45,h*1.15,'#150B0B',.55);rect(0,0,w+u*.4,h*1.1,b,.92,u*.06);rect(-w*.5,-h*.58,u*.5,u*.16,a,.85,u*.12);rect(w*.5,h*.58,u*.5,u*.16,a,.85,u*.12);break;
 case 28:plate('#2A1030',.55);for(let j=0;j<11;j++){const t=j*.628+j*.3,x2=Math.cos(t)*(w*.5+u*.2+k*u*1.1),y2=Math.sin(t)*(h*.6+k*u*.8);rect(x2,y2,u*.15,u*.07,j%2?a:b,f*.85+.15,u*.03)}break;
 case 29:{const bolt=(cx,o)=>poly([[cx+u*.1,-h*.8],[cx-u*.12,-h*.08],[cx,-h*.08],[cx-u*.1,h*.8],[cx+u*.12,h*.06],[cx,h*.06]],a,o);plate('#14163A',.85);bolt(-w*.55-u*.2,f*.8+.2);bolt(w*.55+u*.2,f*.8+.2);rail(b);break}
 case 30:{const tail=sd=>poly([[sd*(w/2+u*.2),-h*.35],[sd*(w/2+u*.7)*k+sd*u*.05,-h*.35],[sd*(w/2+u*.5)*k,0],[sd*(w/2+u*.7)*k+sd*u*.05,h*.55],[sd*(w/2+u*.2),h*.55]],b,.9);tail(-1);tail(1);rect(0,0,(w+u*.5)*k,h*1.0,a,.95);rect(0,h*.52,(w+u*.5)*k,u*.04,b,.8);break}
 case 31:poly([[-u*.25,-h*1.4],[u*.25,-h*1.4],[w*.6,h*.7],[-w*.6,h*.7]],a,.2+.1*k);oval(0,h*.7,w*.6,u*.15,b,.5);plate('#0E1626',.58);break;
 case 32:plate('#120B24',.75);for(let j=0;j<3;j++)rect(Math.sin(age*40+j*2)*u*.2*f,(j-1)*h*.38,w+u*.4,h*.28,j===1?a:b,.55,0);break;
 case 33:plate('#0C2340',.72);for(let j=0;j<3;j++){const pts=[];for(let x2=-w/2-u*.2;x2<=w/2+u*.2;x2+=Math.max(4,u*.15))pts.push([x2,h*.4+j*u*.09+Math.sin(x2/u*1.6+age*6+j)*u*.07]);pts.push([w/2+u*.2,h*.75],[-w/2-u*.2,h*.75]);poly(pts,j%2?a:b,.55)}break;
 case 34:{const hs=u*.45*(1+.15*Math.sin(age*12)),hr=(cx,cy,s,c,o)=>poly(Array.from({length:28},(_,j)=>{const t=j*Math.PI*2/28;return[cx+s/17*16*Math.sin(t)**3,cy-s/17*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]}),c,o);oval(0,0,w*.62,h*.8,a,f*.2);plate('#2B0F22',.82);hr(-w*.55-u*.2,0,hs,b,.95);hr(w*.55+u*.2,0,hs,b,.95);break}
 case 35:for(let j=0;j<4;j++)rect(0,(j-1.5)*h*.3,(w+u*.8)*k,h*.2,j%2?a:b,.75,u*.2);rect(0,0,w+u*.4,h*1.0,'#2A1308',.7);break;
 case 36:poly(Array.from({length:20},(_,j)=>{const t=j*Math.PI/10,rr=Math.max(w*.62,h)*(.6+.4*k)*(j%2?.62:1);return[rr*Math.cos(t),rr*Math.sin(t)*.55]}),a,.95);rect(0,0,w+u*.5,h*1.05,'#1C1230',.93);star(w*.5,-h*.55,u*.2,b,.9,5);break;
 case 37:rect(0,0,(w+u*.8)*k,h*.9,b,.9,u*.35);rect(u*.08,u*.14,(w+u*.8)*k,h*.2,a,.6,u*.35);break;
 case 38:plate('#0A1A22',.72);for(const sx of [-1,1])for(const sy of [-1,1]){rect(sx*(w/2+u*.12),sy*h*.6,u*.35,u*.05,a,.95);rect(sx*(w/2+u*.27),sy*h*.4,u*.05,h*.45,a,.95)}rect(0,(k-.5)*h*1.1,w,u*.03,b,.8);break;
 case 39:rect(0,0,w+u*.7,h*1.2,b,.95);rect(0,0,w+u*.5,h*1.0,'#241A08',.95);rect((k*1.4-.7)*w,0,u*.2,h*1.0,a,.35,u*.2);rect(0,h*.52,w*k,u*.03,a,.8);break;
 }
 return result.map(s=>({...s,opacity:s.opacity*(wide?.78:1)}));
}
// ---- Emoji stickers: vector icons so preview and the exported video match exactly (no emoji font needed). ----
const LEGACY_EMOJIS=[['star','Star','⭐'],['heart','Heart','❤️'],['fire','Fire','🔥'],['bolt','Bolt','⚡'],['sparkle','Sparkle','✨'],['crown','Crown','👑'],['gem','Gem','💎'],['flower','Flower','🌸'],['note','Music','🎵'],['check','Check','✅'],['smile','Smile','😊']];
// Original 11 stay first and keep their ids; every id is saved in projects, so none may ever be renamed or removed.
export const EMOJIS=[...LEGACY_EMOJIS,...NEW_EMOJI_META.map(([id,name])=>[id,name,''])];
export const EMOJI_GROUPS=[{id:'popular',label:'Popular',ids:LEGACY_EMOJIS.map(e=>e[0])},...NEW_EMOJI_GROUPS];
export const EMOJI_POS=[['top','Above word'],['left','Left of word'],['right','Right of word'],['both','Both sides']];
const EMOJI_IDS=new Set(EMOJIS.map(e=>e[0]));
export const isEmoji=id=>EMOJI_IDS.has(id);
const ring=(cx,cy,rx,ry,n=20)=>Array.from({length:n},(_,j)=>[cx+rx*Math.cos(j*Math.PI*2/n),cy+ry*Math.sin(j*Math.PI*2/n)]);
const starPts=(r,n=5,inner=.4,rot=-Math.PI/2)=>Array.from({length:n*2},(_,j)=>{const t=rot+j*Math.PI/n,rr=j%2?r*inner:r;return[rr*Math.cos(t),rr*Math.sin(t)]});
// Each part: [points in a -1..1 box, colour, takesTint]
const PART_CACHE={};
export function emojiParts(id){
 if(Object.prototype.hasOwnProperty.call(EMOJI_ART,id))return PART_CACHE[id]||(PART_CACHE[id]=EMOJI_ART[id]());
 switch(id){
  case 'star':return [[starPts(1),'#FFD43B',1],[starPts(.45,5,.45),'#FFF1A8',0]];
  case 'heart':return [[Array.from({length:28},(_,j)=>{const t=j*Math.PI*2/28;return[.062*16*Math.sin(t)**3*1.0/1*1,-.062*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]}).map(([x,y])=>[x*1.0,y*1.0]),'#FF4D6D',1],[ring(-.38,-.32,.16,.1),'#FFFFFF',0]];
  case 'fire':return [[[[0,-1],[.32,-.55],[.58,-.15],[.66,.35],[.42,.82],[0,1],[-.42,.82],[-.66,.35],[-.52,-.1],[-.26,-.3],[-.2,-.62]],'#FF6B1A',1],[[[0,.05],[.26,.4],[.3,.7],[0,.92],[-.3,.7],[-.26,.4]],'#FFD43B',0]];
  case 'bolt':return [[[[.25,-1],[-.55,.1],[-.05,.1],[-.25,1],[.55,-.15],[.05,-.15]],'#FFD43B',1]];
  case 'sparkle':return [[[[0,-1],[.22,-.22],[1,0],[.22,.22],[0,1],[-.22,.22],[-1,0],[-.22,-.22]],'#7DF9FF',1],[ring(.62,-.62,.16,.16,12),'#FFFFFF',0]];
  case 'crown':return [[[[-1,.6],[-1,-.5],[-.5,0],[0,-.75],[.5,0],[1,-.5],[1,.6]],'#FFC83D',1],[ring(0,.15,.13,.13,12),'#FF4D6D',0],[ring(-.55,.2,.1,.1,12),'#5CE1FF',0],[ring(.55,.2,.1,.1,12),'#5CE1FF',0]];
  case 'gem':return [[[[-.85,-.35],[-.45,-.85],[.45,-.85],[.85,-.35],[0,.95]],'#5CE1FF',1],[[[-.45,-.85],[.45,-.85],[.25,-.35],[-.25,-.35]],'#BFF4FF',0]];
  case 'flower':return [...Array.from({length:5},(_,j)=>[ring(Math.cos(j*1.2566-1.5708)*.52,Math.sin(j*1.2566-1.5708)*.52,.4,.4,14),'#FF8AC9',1]),[ring(0,0,.28,.28,14),'#FFD43B',0]];
  case 'note':return [[ring(-.35,.6,.4,.3,16),'#A98BFF',1],[[[-.05,.58],[.15,.58],[.15,-.85],[-.05,-.85]],'#A98BFF',1],[[[.15,-.85],[.8,-.5],[.8,-.1],[.15,-.45]],'#A98BFF',1]];
  case 'check':return [[ring(0,0,1,1,24),'#3DDC84',1],[[[-.55,.02],[-.35,-.18],[-.1,.1],[.4,-.5],[.6,-.3],[-.1,.5]],'#FFFFFF',0]];
  case 'smile':return [[ring(0,0,1,1,24),'#FFD43B',1],[ring(-.35,-.25,.1,.16,10),'#3B2A00',0],[ring(.35,-.25,.1,.16,10),'#3B2A00',0],[[...Array.from({length:9},(_,j)=>{const t=.25*Math.PI+j*(.5*Math.PI)/8;return[.58*Math.cos(t),.58*Math.sin(t)-.02]}),...Array.from({length:9},(_,j)=>{const t=.75*Math.PI-j*(.5*Math.PI)/8;return[.4*Math.cos(t),.4*Math.sin(t)-.02]})],'#3B2A00',0]];
  default:return [];
 }
}
const backOut=p=>{const c1=1.70158,c3=c1+1;return 1+c3*(p-1)**3+c1*(p-1)**2};
export function emojiArt(id,age,x,y,width,px,opts={}){
 if(!isEmoji(id))return [];
 const size=px*.95*Math.max(.4,Math.min(2.5,(Number(opts.size)||100)/100)), r=size/2, p=clamp(age/.3), pop=Math.max(.01,backOut(p)), bob=Math.sin(age*6)*size*.05, op=clamp(age/.08), tint=hexOr(opts.color,null);
 const pos=opts.pos||'top';
 const spots=pos==='left'?[[x-width/2-r*1.05,y]]:pos==='right'?[[x+width/2+r*1.05,y]]:pos==='both'?[[x-width/2-r*1.05,y],[x+width/2+r*1.05,y]]:[[x+width*.5-r*.2,y-px*.78-r*.35-bob]];
 const out=[];
 for(const [cx,cy] of spots)for(const [pts,c,main] of emojiParts(id))out.push({points:pts.map(([a,b])=>[cx+a*r*pop,cy+b*r*pop]),color:main&&tint?tint:c,opacity:op});
 return out;
}
// Everything drawn behind/around one word: motion-graphic art (premium styles) plus the optional emoji sticker.
export function wordArtShapes(w,st,age,x,y,width,h,px,wide=false){
 const id=isPremium(w.style?.animation) ? w.style.animation : (st.graphicAnim || (isPremium(st.anim) ? st.anim : null)),S=w.style||{},out=[];
 if(isPremium(id)){
  const k=clamp((Number(S.pmArt??st.pmArt??100))/100);
  if(k>0)out.push(...premiumArt(id,age,x,y,width,h,px,wide,{a:S.pmA||st.pmA,b:S.pmB||st.pmB}).map(s=>({...s,opacity:s.opacity*k})));
 }
 const em=S.emoji??st.emoji;
 if(em)out.push(...emojiArt(em,age,x,y,width,px,{size:S.emojiSize??st.emojiSize,pos:S.emojiPos||st.emojiPos,color:S.emojiColor||st.emojiColor}));
 return out;
}
export function artworkForLayout(layout,st,t,wide=false){return layout.lines.flatMap(line=>line.words.flatMap(item=>{const w=item.word;return t>=w.s&&t<w.e?wordArtShapes(w,st,t-w.s,item.x,line.y,item.width,item.px*1.15,item.px,wide):[]}));}
