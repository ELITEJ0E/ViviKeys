// The media element remains the single playhead in both playback modes.
// Additive piano synthesis uses the same decaying harmonic character as the
// existing score-to-piano renderer. No samples or external API are required.
const AHEAD=.14,INTERVAL=25,RELEASE=.12;
const PARTIALS=[[1,1],[2,.44],[3,.23],[4,.12],[6,.045]];
export function pianoVoice(ctx,output,n,when,age,hold){
 const hz=440*2**((n.midi-69)/12),velocity=Math.max(.01,Math.min(1,n.velocity??.5));
 const gate=ctx.createGain(),end=when+hold,attack=Math.min(.007,hold*.4);
 gate.gain.setValueAtTime(age>.007?1:.0001,when);
 if(age<=.007)gate.gain.linearRampToValueAtTime(1,when+attack);
 gate.gain.setValueAtTime(1,end);gate.gain.exponentialRampToValueAtTime(.0001,end+RELEASE);
 gate.connect(output);const parts=[];
 for(let i=0;i<PARTIALS.length;i++){
  const [k,weight]=PARTIALS[i];if(k*hz>=ctx.sampleRate*.47)continue;
  const osc=ctx.createOscillator(),g=ctx.createGain(),decay=1.1+i*.8+hz/2000;
  osc.type='sine';osc.frequency.value=hz*k;
  const level=Math.max(.00001,velocity*.16*weight*Math.exp(-decay*age));
  g.gain.setValueAtTime(level,when);g.gain.exponentialRampToValueAtTime(Math.max(.00001,level*Math.exp(-decay*(hold+RELEASE))),end+RELEASE);
  osc.connect(g);g.connect(gate);parts.push([osc,g]);osc.start(when);osc.stop(end+RELEASE+.01);
 }
 let disposed=false,remaining=parts.length;
 const dispose=()=>{if(disposed)return;disposed=true;for(const [osc,g] of parts){osc.onended=null;try{osc.stop();}catch{}osc.disconnect();g.disconnect();}gate.disconnect();};
 for(const [osc]of parts)osc.onended=()=>{if(--remaining===0)dispose();};
 return {end:end+RELEASE+.02,dispose};
}
export function createPianoPlayback(media,context,notes,{hand='both',loopEnd=Infinity,voice=pianoVoice}={}){
 const events=notes.filter(n=>(hand==='both'||n.hand===hand)&&Number.isFinite(n.start)&&Number.isFinite(n.end)&&n.end>n.start&&n.midi>=21&&n.midi<=108).sort((a,b)=>a.start-b.start);
 const master=context.createGain(),compressor=context.createDynamicsCompressor();master.gain.value=.9;compressor.threshold.value=-17;compressor.ratio.value=4;master.connect(compressor);compressor.connect(context.destination);
 let cursor=0,waiting=false,disposed=false,anchor=null;const voices=new Set();
 function silence(){for(const v of voices)v.dispose();voices.clear();anchor=null;cursor=0;}
 function tick(){
  if(disposed)return;
  if(waiting||media.paused||media.ended||media.seeking||media.readyState<2||context.state!=='running'){if(anchor)silence();return;}
  const t=media.currentTime,now=context.currentTime,rate=media.playbackRate;
  if(!Number.isFinite(t)||!Number.isFinite(rate)||rate<=0)return;
  if(anchor&&Math.abs(t-(anchor.t+(now-anchor.now)*anchor.rate))>.16)silence();
  if(!anchor)anchor={t,now,rate};
  for(const v of voices)if(v.end<=now){v.dispose();voices.delete(v);}
  const horizon=Math.min(loopEnd,t+AHEAD*rate);
  while(cursor<events.length&&events[cursor].start<=horizon){
   const n=events[cursor++],end=Math.min(n.end,loopEnd);
   if(end<=t||n.start>=loopEnd)continue;
   const start=Math.max(t,n.start),when=now+Math.max(0,(start-t)/rate),age=Math.max(0,(t-n.start)/rate),hold=(end-start)/rate;
   if(hold>.001)voices.add(voice(context,master,n,when,age,hold));
  }
 }
 const reset=()=>{silence();tick();},wait=()=>{waiting=true;silence();},play=()=>{waiting=false;reset();};
 const listeners={play,playing:play,pause:silence,ended:silence,seeking:silence,seeked:reset,ratechange:reset,waiting:wait,emptied:wait};
 for(const [event,fn] of Object.entries(listeners))media.addEventListener(event,fn);
 const timer=setInterval(tick,INTERVAL);tick();
 return {tick,dispose(){disposed=true;clearInterval(timer);for(const [event,fn]of Object.entries(listeners))media.removeEventListener(event,fn);silence();master.disconnect();compressor.disconnect();}};
}
