'use client';
import { artworkForLayout } from '../lib/premium-motion';
export default function PremiumArtwork({layout,style,time,scale=1,wide=false}) {
 const shapes=artworkForLayout(layout,style,time,wide);
 if(!shapes.length)return null;
 return <svg aria-hidden="true" width="100%" height="100%" viewBox={`${-layout.width/2} ${-layout.height/2} ${layout.width} ${layout.height}`} style={{position:'absolute',inset:0,overflow:'visible',pointerEvents:'none',width:layout.width*scale,height:layout.height*scale}}>{shapes.map((s,i)=><polygon key={i} points={s.points.map(p=>p.join(',')).join(' ')} fill={s.color} opacity={s.opacity}/>)}</svg>;
}
