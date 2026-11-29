import {name} from './music.js';
import {notePosition} from './transcription.js';
function firstAtLeast(a,value){let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<value)lo=m+1;else hi=m;}return lo;}

export function indexRollNotes(notes){const sorted=[...notes].sort((a,b)=>a.start-b.start||a.midi-b.midi),starts=sorted.map(n=>n.start);let max=-Infinity;const ends=sorted.map(n=>max=Math.max(max,n.end));return {notes:sorted,starts,ends};}
export function paintRoll(ctx,{w,h,kh,all,x=0,t,ahead,notes,starts,ends,labels=true,light=false,bpm=120,railWidth=w,target=[21,108]}){
 const hit=Math.max(1,h-kh);
   // Binary search the time window, including older notes still held down.
   const from=firstAtLeast(ends,t),to=firstAtLeast(starts,t+Number(ahead)+1e-8),ns=notes.slice(from,to).filter(n=>n.end>t);
   const ks=all.filter(k=>k.x+k.w>x&&k.x<x+w).map(k=>({...k,x:k.x-x})),map=new Map(ks.map(k=>[k.m,k])),active=new Map(ns.filter(n=>n.start<=t&&n.end>t).map(n=>[n.midi,n]));
   ctx.fillStyle=light?'#eef2f8':'#101219';ctx.fillRect(0,0,w,h);
   for(const k of ks.filter(k=>!k.b)){ctx.fillStyle=light?(k.m%12===0?'#e0e8f3':'#f1f4f9'):(k.m%12===0?'#191d27':'#141720');ctx.fillRect(k.x,0,k.w,hit);ctx.strokeStyle=light?'#d1dbe8':'#262a34';ctx.lineWidth=1;ctx.strokeRect(k.x,0,k.w,hit);}
   const beat=bpm>0?60/bpm:1;
   for(let b=Math.ceil(t/beat);b*beat<t+ahead;b++){const y=hit-(b*beat-t)*hit/ahead;ctx.strokeStyle=light?'#c8d3e3':'#2b303b';ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
   for(const n of ns){const k=map.get(n.midi);if(!k)continue;const {top:y,bottom:b}=notePosition(n,t,hit,ahead);if(b<=y)continue;const g=ctx.createLinearGradient(0,y,0,b);g.addColorStop(0,n.hand==='left'?'#8ccaff':'#ffb0d0');g.addColorStop(1,n.hand==='left'?'#358af1':'#ef73a4');ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(k.x+.7,y,Math.max(1,k.w-1.4),b-y,Math.min(3,(b-y)/2));ctx.fill();}
   ctx.fillStyle=light?'#8998ad':'#c8d3e2';ctx.fillRect(0,hit-1,w,1.5);
   for(const b of [false,true])for(const k of ks.filter(k=>k.b===b)){const n=active.get(k.m);ctx.fillStyle=n?(n.hand==='left'?'#65b3ff':'#ff98c3'):b?'#1b1d26':'#f5f5f7';ctx.fillRect(k.x,hit,k.w,b?kh*.62:kh);ctx.strokeStyle='#5b606c';ctx.lineWidth=.5;ctx.strokeRect(k.x,hit,k.w,b?kh*.62:kh);if(labels&&!b&&(k.w>=15||k.m%12===0)){ctx.fillStyle='#616774';ctx.font=Math.min(Math.max(10,w/90),k.w*.65)+'px system-ui';ctx.textAlign='center';ctx.fillText(name(k.m),k.x+k.w/2,h-7);}}
   // Center points define which pitches are genuinely visible; the
   // partly clipped neighboring keys don't inflate the selected octave span.
   const centers=ks.filter(k=>k.x+k.w/2>=0&&k.x+k.w/2<w),lo=centers[0]?.m??target[0],hi=centers.at(-1)?.m??target[1];
   if(railWidth>w+1){ctx.font=Math.max(11,Math.round(w/100))+'px system-ui';ctx.fillStyle=light?'#506078':'#c0c7d5';if(ns.some(n=>n.midi<lo)){ctx.textAlign='left';ctx.fillText('‹ Lower notes',8,16);}if(ns.some(n=>n.midi>hi)){ctx.textAlign='right';ctx.fillText('Higher notes ›',w-8,16);}}

 return {lo,hi,activePitches:[...active.keys()].sort((a,b)=>a-b)};
}
