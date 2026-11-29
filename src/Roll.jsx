import React,{useEffect,useRef,useMemo,useLayoutEffect} from 'react';
import {keys,name} from './music.js';
import {keyboardRange,notePosition,zoomKeyboardRange,portraitKeyboardRange} from './transcription.js';
import {preparePianoNotes} from './grandPiano.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const whites=(lo,hi)=>keys(lo,hi,1).filter(k=>!k.b).length;
function firstAtLeast(a,value){let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<value)lo=m+1;else hi=m;}return lo;}
export default function Roll({song,audio,range,hand,labels,ahead,theme,fullscreen=false,octaveOffset=0,pianoMode=false,navigation}){
 const ref=useRef(null),scroll=useRef(null),strip=useRef(null),layout=useRef(null),drag=useRef(null),latest=useRef(null);
 const rawNotes=useMemo(()=>(song?.notes||[]).filter(n=>hand==='both'||n.hand===hand),[song?.notes,hand]);
 const notes=useMemo(()=>[...(pianoMode?preparePianoNotes(rawNotes):rawNotes)].sort((a,b)=>a.start-b.start||a.midi-b.midi),[rawNotes,pianoMode]);
 const starts=useMemo(()=>notes.map(n=>n.start),[notes]),ends=useMemo(()=>{let max=-Infinity;return notes.map(n=>max=Math.max(max,n.end));},[notes]);
 const focused=useMemo(()=>keyboardRange(rawNotes,true),[rawNotes]),zoomed=useMemo(()=>zoomKeyboardRange(rawNotes,octaveOffset),[rawNotes,octaveOffset]),portraitRange=useMemo(()=>portraitKeyboardRange(rawNotes,octaveOffset),[rawNotes,octaveOffset]);
 latest.current={song,audio,labels,ahead,theme,fullscreen,notes,starts,ends};
 // Native horizontal overflow is the sole pan state. A sticky, viewport-sized
 // canvas draws only the visible portion, not a huge backing bitmap.
 useLayoutEffect(()=>{
  const host=scroll.current,canvas=ref.current,rail=strip.current;let initialized=false;
  function resize(){
   const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),portrait=matchMedia('(max-width:750px) and (orientation:portrait)').matches;
   let target=range==='zoom'?zoomed:range==='wide'?portraitKeyboardRange(rawNotes,octaveOffset):range==='auto'?portrait?portraitRange:focused:focused;
   if(range==='wide'){let lo=clamp(target[0],21,60);target=[lo,lo+48];}
   if(range==='auto'&&!portrait&&target[1]-target[0]>48){let lo=clamp(portraitRange[0],21,60);target=[lo,lo+48];}
   const full=range==='88',fit=full||range==='focus',domain=full?[21,108]:fit?focused:[21,108];
   if(full)target=domain;if(range==='focus')target=domain;
   const visibleWhites=range==='zoom'?21:range==='wide'?28:whites(...target),totalWhites=whites(...domain),railWidth=fit?w:Math.max(w,w*totalWhites/visibleWhites);
   const all=keys(...domain,railWidth),old=layout.current,oldCenter=old&&old.railWidth>0?(host.scrollLeft+old.w/2)/old.railWidth:null;
   rail.style.width=railWidth+'px';canvas.style.width=w+'px';canvas.style.height=h+'px';
   layout.current={w,h,railWidth,all,target,domain,visibleWhites};
   if(!initialized){const k=all.find(k=>k.m===target[0]);host.scrollLeft=clamp(k?.x||0,0,railWidth-w);initialized=true;}
   else if(oldCenter!=null)host.scrollLeft=clamp(oldCenter*railWidth-w/2,0,railWidth-w);
   host.dataset.pannable=String(railWidth>w+1);
  }
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  if(navigation)navigation.current={shift(direction){const l=layout.current;if(l)host.scrollBy({left:direction*l.railWidth/whites(...l.domain)*7,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}};
  return()=>{ro.disconnect();if(navigation)navigation.current=null;};
 },[range,rawNotes,focused,zoomed,portraitRange,octaveOffset,navigation]);
 useEffect(()=>{
  const host=scroll.current;
  // Trackpads deliver deltaX directly to the scroll surface. Shift+wheel works for
  // ordinary mouse wheels; plain vertical wheel remains document scrolling.
  function wheel(e){if(host.scrollWidth<=host.clientWidth)return;const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.shiftKey?e.deltaY:0;if(!delta)return;e.preventDefault();host.scrollLeft+=delta*(e.deltaMode===1?16:e.deltaMode===2?host.clientWidth:1);}
  host.addEventListener('wheel',wheel,{passive:false});return()=>host.removeEventListener('wheel',wheel);
 },[]);
 useEffect(()=>{
  let frame,last='';const c=ref.current,ctx=c.getContext('2d'),host=scroll.current;
  function draw(){
   frame=requestAnimationFrame(draw);const l=layout.current;if(!l)return;
   const {song,audio,labels,ahead,theme,fullscreen,notes,starts,ends}=latest.current,t=audio.current?.currentTime||0,{w,h,railWidth,all,target}=l,x=host.scrollLeft,dpr=Math.min(2,devicePixelRatio||1);
   const stamp=[t,w,h,x,railWidth,ahead,labels,theme,fullscreen,song?.id,hand,range].join('|');
   if(stamp===last)return;last=stamp;
   if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
   ctx.setTransform(dpr,0,0,dpr,0,0);const kh=Math.min(h*.45,Math.max(30,Math.min(fullscreen?84:76,h*.25))),hit=Math.max(1,h-kh);
   // Binary search the time window, including older notes still held down.
   const from=firstAtLeast(ends,t),to=firstAtLeast(starts,t+Number(ahead)+1e-8),ns=notes.slice(from,to).filter(n=>n.end>t);
   const ks=all.filter(k=>k.x+k.w>x&&k.x<x+w).map(k=>({...k,x:k.x-x})),map=new Map(ks.map(k=>[k.m,k])),active=new Map(ns.filter(n=>n.start<=t&&n.end>t).map(n=>[n.midi,n]));
   ctx.fillStyle='#101219';ctx.fillRect(0,0,w,h);
   for(const k of ks.filter(k=>!k.b)){ctx.fillStyle=k.m%12===0?'#191d27':'#141720';ctx.fillRect(k.x,0,k.w,hit);ctx.strokeStyle='#262a34';ctx.lineWidth=1;ctx.strokeRect(k.x,0,k.w,hit);}
   const beat=song?.harmony?.estimatedBpm?60/song.harmony.estimatedBpm:1;
   for(let b=Math.ceil(t/beat);b*beat<t+ahead;b++){const y=hit-(b*beat-t)*hit/ahead;ctx.strokeStyle='#2b303b';ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
   for(const n of ns){const k=map.get(n.midi);if(!k)continue;const {top:y,bottom:b}=notePosition(n,t,hit,ahead);if(b<=y)continue;const g=ctx.createLinearGradient(0,y,0,b);g.addColorStop(0,n.hand==='left'?'#8ccaff':'#ffb0d0');g.addColorStop(1,n.hand==='left'?'#358af1':'#ef73a4');ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(k.x+.7,y,Math.max(1,k.w-1.4),b-y,Math.min(3,(b-y)/2));ctx.fill();}
   ctx.fillStyle='#c8d3e2';ctx.fillRect(0,hit-1,w,1.5);
   for(const b of [false,true])for(const k of ks.filter(k=>k.b===b)){const n=active.get(k.m);ctx.fillStyle=n?(n.hand==='left'?'#65b3ff':'#ff98c3'):b?'#1b1d26':'#f5f5f7';ctx.fillRect(k.x,hit,k.w,b?kh*.62:kh);ctx.strokeStyle='#5b606c';ctx.lineWidth=.5;ctx.strokeRect(k.x,hit,k.w,b?kh*.62:kh);if(labels&&!b&&(k.w>=15||k.m%12===0)){ctx.fillStyle='#616774';ctx.font=Math.min(10,k.w*.65)+'px system-ui';ctx.textAlign='center';ctx.fillText(name(k.m),k.x+k.w/2,h-7);}}
   // Center points define which pitches are genuinely visible; the
   // partly clipped neighboring keys don't inflate the selected octave span.
   const centers=ks.filter(k=>k.x+k.w/2>=0&&k.x+k.w/2<w),lo=centers[0]?.m??target[0],hi=centers.at(-1)?.m??target[1];
   if(railWidth>w+1){ctx.font='11px system-ui';ctx.fillStyle='#c0c7d5';if(ns.some(n=>n.midi<lo)){ctx.textAlign='left';ctx.fillText('‹ Lower notes',8,16);}if(ns.some(n=>n.midi>hi)){ctx.textAlign='right';ctx.fillText('Higher notes ›',w-8,16);}}
   c.dataset.range=lo+':'+hi;c.dataset.activePitches=[...active.keys()].sort((a,b)=>a-b).join(',');
  }
  draw();return()=>cancelAnimationFrame(frame);
 },[hand,range,notes,song?.id,labels,ahead,theme,fullscreen]);
 function down(e){if(e.pointerType!=='mouse'||e.button!==0||scroll.current.scrollWidth<=scroll.current.clientWidth)return;drag.current={id:e.pointerId,x:e.clientX,left:scroll.current.scrollLeft};e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.dragging='true';}
 function move(e){const d=drag.current;if(d?.id===e.pointerId){scroll.current.scrollLeft=d.left+d.x-e.clientX;e.preventDefault();}}
 function end(e){if(drag.current?.id===e.pointerId){drag.current=null;delete e.currentTarget.dataset.dragging;}}
 function key(e){if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();navigation?.current?.shift(e.key==='ArrowLeft'?-1:1);}}
 return <div ref={scroll} className="roll-scroll" role="region" aria-label="Scrollable piano keyboard" tabIndex={0} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><div className="roll-strip" ref={strip}><canvas ref={ref} aria-label="Synchronized falling notes and piano keyboard"/></div></div>;
}
