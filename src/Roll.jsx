import React,{useEffect,useRef,useMemo,useLayoutEffect} from 'react';
import {keys,name} from './music.js';
import {keyboardRange,notePosition,zoomKeyboardRange,portraitKeyboardRange} from './transcription.js';
import {zoomGeometry} from './rollZoom.js';
import {preparePianoNotes} from './grandPiano.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const whites=(lo,hi)=>keys(lo,hi,1).filter(k=>!k.b).length;
function firstAtLeast(a,value){let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<value)lo=m+1;else hi=m;}return lo;}
function Roll({song,audio,range,hand,labels,ahead,theme,fullscreen=false,octaveOffset=0,pianoMode=false,navigation,onZoom,active=true}){
 const ref=useRef(null),scroll=useRef(null),strip=useRef(null),layout=useRef(null),drag=useRef(null),latest=useRef(null),zoom=useRef(null),pinch=useRef(null),onZoomRef=useRef(null);
 const rawNotes=useMemo(()=>(song?.notes||[]).filter(n=>hand==='both'||n.hand===hand),[song?.notes,hand]);
 const notes=useMemo(()=>[...(pianoMode?preparePianoNotes(rawNotes):rawNotes)].sort((a,b)=>a.start-b.start||a.midi-b.midi),[rawNotes,pianoMode]);
 const starts=useMemo(()=>notes.map(n=>n.start),[notes]),ends=useMemo(()=>{let max=-Infinity;return notes.map(n=>max=Math.max(max,n.end));},[notes]);
 const focused=useMemo(()=>keyboardRange(rawNotes,true),[rawNotes]),zoomed=useMemo(()=>zoomKeyboardRange(rawNotes,octaveOffset),[rawNotes,octaveOffset]),portraitRange=useMemo(()=>portraitKeyboardRange(rawNotes,octaveOffset),[rawNotes,octaveOffset]);
 latest.current={song,audio,labels,ahead,theme,fullscreen,notes,starts,ends};onZoomRef.current=onZoom;
 // Native horizontal overflow is the sole pan state. A sticky, viewport-sized
 // canvas draws only the visible portion, not a huge backing bitmap.
 useLayoutEffect(()=>{
  const host=scroll.current,canvas=ref.current,rail=strip.current;let initialized=false;
  const domain=[21,108],totalWhites=whites(...domain);
  function apply(width,left){
   const l=layout.current;if(!l)return;
   l.railWidth=width;l.all=keys(...domain,width);rail.style.width=width+'px';host.scrollLeft=clamp(left,0,width-l.w);
   host.dataset.pannable=String(width>l.w+1);host.dataset.zoom=String(width/l.w);
   onZoomRef.current?.(Math.round(width/l.w*100));
  }
  function resize(){
   if(!host.clientWidth||!host.clientHeight)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),portrait=matchMedia('(max-width:750px) and (orientation:portrait)').matches;
   let target=range==='zoom'?zoomed:range==='wide'?portraitKeyboardRange(rawNotes,octaveOffset):range==='auto'?portrait?portraitRange:focused:focused;
   if(range==='wide'){let lo=clamp(target[0],21,60);target=[lo,lo+48];}
   if(range==='auto'&&!portrait&&target[1]-target[0]>48){let lo=clamp(portraitRange[0],21,60);target=[lo,lo+48];}
   if(range==='88')target=domain;
   const visibleWhites=range==='zoom'?21:range==='wide'?28:whites(...target);
   const presetWidth=Math.max(w,w*totalWhites/visibleWhites),old=layout.current;
   const oldCenter=old&&old.railWidth>0?(host.scrollLeft+old.w/2)/old.railWidth:null;
   const width=initialized&&zoom.current!=null?w*zoom.current:presetWidth;
   canvas.style.width=w+'px';canvas.style.height=h+'px';
   layout.current={w,h,railWidth:width,all:keys(...domain,width),target,domain,visibleWhites};
   let left=0;
   if(!initialized){zoom.current=null;left=layout.current.all.find(k=>k.m===target[0])?.x||0;initialized=true;}
   else if(oldCenter!=null)left=oldCenter*width-w/2;
   apply(width,left);
  }
  function change(factor,anchor,nextAnchor=anchor){
   const l=layout.current;if(!l||!Number.isFinite(factor)||factor<=0)return;
   const x=anchor??l.w/2,geometry=zoomGeometry(l.w,l.railWidth,host.scrollLeft,factor,x,7,totalWhites,nextAnchor??x);
   zoom.current=geometry.railWidth/l.w;apply(geometry.railWidth,geometry.left);
  }
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  if(navigation)navigation.current={shift(direction){const l=layout.current;if(l)host.scrollBy({left:direction*l.railWidth/totalWhites*7,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});},zoom:change,reset(){initialized=false;resize();}};
  // Keep the imperative zoom handler stable across ordinary playback frames.
  host.__vkZoom=change;
  return()=>{ro.disconnect();delete host.__vkZoom;if(navigation)navigation.current=null;};
 },[range,rawNotes,focused,zoomed,portraitRange,octaveOffset,navigation]);
 useEffect(()=>{
  const host=scroll.current;
  function wheel(e){
   const scale=e.deltaMode===1?16:e.deltaMode===2?host.clientWidth:1;
   if(e.ctrlKey||e.metaKey){e.preventDefault();host.__vkZoom?.(Math.exp(-e.deltaY*scale*.008),e.clientX-host.getBoundingClientRect().left);return;}
   if(host.scrollWidth<=host.clientWidth)return;
   const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.shiftKey?e.deltaY:0;if(!delta)return;e.preventDefault();host.scrollLeft+=delta*scale;
  }
  const geometry=touches=>{const a=touches[0],b=touches[1];return {distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),x:(a.clientX+b.clientX)/2-host.getBoundingClientRect().left};};
  function start(e){if(e.touches.length===2){e.preventDefault();pinch.current=geometry(e.touches);}}
  function move(e){if(e.touches.length!==2){pinch.current=null;return;}e.preventDefault();const next=geometry(e.touches),prev=pinch.current;if(prev&&prev.distance>4&&next.distance>4)host.__vkZoom?.(next.distance/prev.distance,prev.x,next.x);pinch.current=next;}
  function end(e){if(e.touches.length!==2)pinch.current=null;}
  // Safari desktop exposes gesture events rather than ctrl+wheel on some
  // trackpads. Ignore those events during an active touchscreen pinch.
  let gestureScale=1;
  function gestureStart(e){e.preventDefault();gestureScale=1;}
  function gestureChange(e){e.preventDefault();if(pinch.current)return;const s=Number(e.scale);if(s>0){host.__vkZoom?.(s/gestureScale,(e.clientX??host.getBoundingClientRect().left+host.clientWidth/2)-host.getBoundingClientRect().left);gestureScale=s;}}
  function gestureEnd(e){e.preventDefault();gestureScale=1;}
  host.addEventListener('wheel',wheel,{passive:false});host.addEventListener('touchstart',start,{passive:false});host.addEventListener('touchmove',move,{passive:false});host.addEventListener('touchend',end);host.addEventListener('touchcancel',end);
  host.addEventListener('gesturestart',gestureStart,{passive:false});host.addEventListener('gesturechange',gestureChange,{passive:false});host.addEventListener('gestureend',gestureEnd,{passive:false});
  return()=>{host.removeEventListener('wheel',wheel);host.removeEventListener('touchstart',start);host.removeEventListener('touchmove',move);host.removeEventListener('touchend',end);host.removeEventListener('touchcancel',end);host.removeEventListener('gesturestart',gestureStart);host.removeEventListener('gesturechange',gestureChange);host.removeEventListener('gestureend',gestureEnd);};
 },[]);
 useEffect(()=>{
  if(!active)return;let frame,last='';const c=ref.current,ctx=c.getContext('2d'),host=scroll.current;
  function draw(){
   frame=requestAnimationFrame(draw);const l=layout.current;if(!l)return;
   const {song,audio,labels,ahead,theme,fullscreen,notes,starts,ends}=latest.current,t=audio.current?.currentTime||0,{w,h,railWidth,all,target}=l,x=host.scrollLeft,dpr=Math.min(2,devicePixelRatio||1);
   const light=theme==='light'||theme==='system'&&matchMedia('(prefers-color-scheme:light)').matches;
   const stamp=[t,w,h,x,railWidth,ahead,labels,light,fullscreen,song?.id,hand,range].join('|');
   if(stamp===last)return;last=stamp;
   if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
   ctx.setTransform(dpr,0,0,dpr,0,0);const kh=Math.min(h*.45,Math.max(30,Math.min(fullscreen?84:76,h*.25))),hit=Math.max(1,h-kh);
   // Binary search the time window, including older notes still held down.
   const from=firstAtLeast(ends,t),to=firstAtLeast(starts,t+Number(ahead)+1e-8),ns=notes.slice(from,to).filter(n=>n.end>t);
   const ks=all.filter(k=>k.x+k.w>x&&k.x<x+w).map(k=>({...k,x:k.x-x})),map=new Map(ks.map(k=>[k.m,k])),active=new Map(ns.filter(n=>n.start<=t&&n.end>t).map(n=>[n.midi,n]));
   ctx.fillStyle=light?'#eef2f8':'#101219';ctx.fillRect(0,0,w,h);
   for(const k of ks.filter(k=>!k.b)){ctx.fillStyle=light?(k.m%12===0?'#e0e8f3':'#f1f4f9'):(k.m%12===0?'#191d27':'#141720');ctx.fillRect(k.x,0,k.w,hit);ctx.strokeStyle=light?'#d1dbe8':'#262a34';ctx.lineWidth=1;ctx.strokeRect(k.x,0,k.w,hit);}
   const beat=song?.harmony?.estimatedBpm?60/song.harmony.estimatedBpm:1;
   for(let b=Math.ceil(t/beat);b*beat<t+ahead;b++){const y=hit-(b*beat-t)*hit/ahead;ctx.strokeStyle=light?'#c8d3e3':'#2b303b';ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
   for(const n of ns){const k=map.get(n.midi);if(!k)continue;const {top:y,bottom:b}=notePosition(n,t,hit,ahead);if(b<=y)continue;const g=ctx.createLinearGradient(0,y,0,b);g.addColorStop(0,n.hand==='left'?'#8ccaff':'#ffb0d0');g.addColorStop(1,n.hand==='left'?'#358af1':'#ef73a4');ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(k.x+.7,y,Math.max(1,k.w-1.4),b-y,Math.min(3,(b-y)/2));ctx.fill();}
   ctx.fillStyle=light?'#8998ad':'#c8d3e2';ctx.fillRect(0,hit-1,w,1.5);
   for(const b of [false,true])for(const k of ks.filter(k=>k.b===b)){const n=active.get(k.m);ctx.fillStyle=n?(n.hand==='left'?'#65b3ff':'#ff98c3'):b?'#1b1d26':'#f5f5f7';ctx.fillRect(k.x,hit,k.w,b?kh*.62:kh);ctx.strokeStyle='#5b606c';ctx.lineWidth=.5;ctx.strokeRect(k.x,hit,k.w,b?kh*.62:kh);if(labels&&!b&&(k.w>=15||k.m%12===0)){ctx.fillStyle='#616774';ctx.font=Math.min(10,k.w*.65)+'px system-ui';ctx.textAlign='center';ctx.fillText(name(k.m),k.x+k.w/2,h-7);}}
   // Center points define which pitches are genuinely visible; the
   // partly clipped neighboring keys don't inflate the selected octave span.
   const centers=ks.filter(k=>k.x+k.w/2>=0&&k.x+k.w/2<w),lo=centers[0]?.m??target[0],hi=centers.at(-1)?.m??target[1];
   if(railWidth>w+1){ctx.font='11px system-ui';ctx.fillStyle=light?'#506078':'#c0c7d5';if(ns.some(n=>n.midi<lo)){ctx.textAlign='left';ctx.fillText('‹ Lower notes',8,16);}if(ns.some(n=>n.midi>hi)){ctx.textAlign='right';ctx.fillText('Higher notes ›',w-8,16);}}
   c.dataset.range=lo+':'+hi;c.dataset.activePitches=[...active.keys()].sort((a,b)=>a-b).join(',');
  }
  draw();return()=>cancelAnimationFrame(frame);
 },[hand,range,notes,song?.id,labels,ahead,theme,fullscreen,active]);
 function down(e){if(e.pointerType!=='mouse'||e.button!==0||scroll.current.scrollWidth<=scroll.current.clientWidth)return;drag.current={id:e.pointerId,x:e.clientX,left:scroll.current.scrollLeft};e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.dragging='true';}
 function move(e){const d=drag.current;if(d?.id===e.pointerId){scroll.current.scrollLeft=d.left+d.x-e.clientX;e.preventDefault();}}
 function end(e){if(drag.current?.id===e.pointerId){drag.current=null;delete e.currentTarget.dataset.dragging;}}
 function key(e){if(['+','=','-','0'].includes(e.key)){e.preventDefault();e.stopPropagation();if(e.key==='0')navigation?.current?.reset();else navigation?.current?.zoom(e.key==='-'?1/1.2:1.2);return;}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();navigation?.current?.shift(e.key==='ArrowLeft'?-1:1);}}
 return <div ref={scroll} className="roll-scroll" role="region" aria-label="Scrollable piano keyboard" tabIndex={0} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><div className="roll-strip" ref={strip}><canvas ref={ref} aria-label="Synchronized falling notes and piano keyboard"/></div></div>;
}

export default React.memo(Roll);
