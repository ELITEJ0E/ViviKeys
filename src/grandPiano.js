// Recorded Salamander Grand Piano V3. See /piano-credits.txt.
// Recorded stereo strings with a longer damper release and diffuse room return.
import {applyPianoRoom,ROOM_MIX} from './pianoRoom.js';
export const GRAND_RATE=24000;
export const ROOTS=Array.from({length:30},(_,i)=>21+i*3);
export const PIANO_RENDER_VERSION=7;
const valid=n=>Number.isInteger(n.midi)&&n.midi>=21&&n.midi<=108&&Number.isFinite(n.start)&&Number.isFinite(n.end)&&n.start>=0&&n.end>n.start;
export function sampleFor(note){const v=Math.max(0,Math.min(1,Number.isFinite(note.velocity)?note.velocity:.55));const layer=v<.35?5:v<.72?10:14,root=Math.max(21,Math.min(108,21+Math.round((note.midi-21)/3)*3));return {layer,root,key:layer+':'+root,velocity:v};}
export function preparePianoNotes(notes,hand='both',articulation='exact'){
 // A physical key cannot strike two simultaneous unisons. Collapse only
 // overlapping same-pitch detections with near-coincident onsets (40 ms).
 // Distinct rhythmic re-attacks, including fast non-overlapping notes, remain.
 const groups=new Map();
 for(const n of notes){if(!valid(n)||(hand!=='both'&&n.hand!==hand))continue;if(!groups.has(n.midi))groups.set(n.midi,[]);groups.get(n.midi).push({...n});}
 const out=[];
 for(const group of groups.values()){
  group.sort((a,b)=>a.start-b.start||b.end-a.end);const unique=[];
  for(const n of group){const last=unique.at(-1);if(last&&((Math.abs(n.start-last.start)<1e-7)||(n.retrigger!==true&&n.start<last.end&&n.start-last.start<=.040+1e-9)||(articulation==='natural'&&n.retrigger!==true&&n.start-last.start<=.100+1e-9&&n.start-last.end<=.012+1e-9))){last.end=Math.max(last.end,n.end);last.velocity=Math.max(last.velocity??.55,n.velocity??.55);continue;}unique.push(n);}
  for(let i=0;i<unique.length;i++){const n=unique[i],nextStart=unique[i+1]?.start??Infinity;out.push({...n,end:Math.min(n.end,nextStart),nextStart});}
 }
 return out.filter(n=>n.end>n.start).sort((a,b)=>a.start-b.start||a.midi-b.midi);
}
// Canonical performance list: clean the complete recording BEFORE filtering hands.
// The original notes remain editable and exact articulation is selectable.
export function performanceNotes(notes,sourceType,articulation='natural'){
 return preparePianoNotes(notes,'both',sourceType==='score'?'exact':articulation).map(({nextStart,...n})=>n);
}
// Trim only short encoder/sample lead-in, retaining the recorded attack.
export function alignSample(left,right,rate=GRAND_RATE){
 const len=Math.min(left.length,right?.length??left.length),probe=Math.min(len,Math.round(rate*.12));
 let peak=0;for(let i=0;i<probe;i++)peak=Math.max(peak,Math.abs(left[i]),Math.abs(right?.[i]??0));
 const threshold=Math.max(.0008,peak*.025),limit=Math.min(probe,Math.round(rate*.055));let onset=0;
 for(let i=0;i<limit;i++){if(Math.max(Math.abs(left[i]),Math.abs(right?.[i]??0))>=threshold){onset=Math.max(0,i-Math.round(rate*.002));break;}}
 return {left:left.slice(onset),right:right?.slice(onset)??null};
}
export function neededSamples(notes,hand='both'){const map=new Map();for(const n of preparePianoNotes(notes,hand)){const s=sampleFor(n);map.set(s.key,s);}return [...map.values()];}
// A lightly pedaled grand: initial damper settling followed by the slower
// decay of the recorded string. No new attacks or delayed copies.
export function resonanceEnvelope(midi,elapsed){
 if(elapsed<=0)return 1;
 const bass=midi<48,mid=midi<72;
 const fast=bass?.34:mid?.29:.22,slow=bass?1.18:mid?.96:.72;
 return .55*Math.exp(-elapsed/fast)+.45*Math.exp(-elapsed/slow);
}
export function mixGrandPiano(notes,duration,hand,samples,rate=GRAND_RATE,room=ROOM_MIX){
 if(!Number.isFinite(duration)||duration<=0||duration>900)throw Error('Invalid piano duration');
 const length=Math.max(1,Math.round(duration*rate)),mix=new Float32Array(length*2);
 for(const n of preparePianoNotes(notes,hand)){
  const s=sampleFor(n),sample=samples[s.key];if(!sample)throw Error('Missing acoustic sample '+s.key);
  const l=sample.left,r=sample.right||l,step=2**((n.midi-s.root)/12),start=Math.round(n.start*rate);
  const hold=Math.max(1,Math.round(n.end*rate)-start);
  // Each key owns its own recorded decay. A note-off gradually damps the
  // string; another pitch never cuts it off. Same-key re-strikes damp the
  // residual tail smoothly without replaying the old hammer transient.
  const release=Math.max(1,Math.round((n.midi<48?3.4:n.midi<72?2.8:2.2)*rate));
  const untilNext=Number.isFinite(n.nextStart)?Math.max(0,Math.round(n.nextStart*rate)-start):Infinity;
  const sampleCount=Math.floor((Math.min(l.length,r.length)-1)/step);
  const count=Math.min(length-start,hold+release,sampleCount);
  if(count<=0)continue;
  const gain=.32*(.45+.55*s.velocity);
  const cut=count<hold+release;
  for(let j=0;j<count;j++){
   const x=j*step,k=x|0,q=x-k;
   const attack=Math.min(1,(j+1)/(rate*.002));
   const damper=resonanceEnvelope(n.midi,(j-hold)/rate);
   const restrike=j<untilNext?1:.20+.80*Math.exp(-(j-untilNext)/(rate*.13));
   const endFade=Math.min(1,(count-1-j)/Math.max(1,Math.min(Math.round(rate*(cut?.035:.14)),Math.floor(count/2))));
   const a=attack*damper*restrike*endFade*gain,i=(start+j)*2;
   mix[i]+=(l[k]+(l[k+1]-l[k])*q)*a;
   mix[i+1]+=(r[k]+(r[k+1]-r[k])*q)*a;
  }
 }
 // Add a quiet, dense stereo acoustic field, never a separately delayed hammer.
 // Normalize the complete dry + wet mix together to preserve headroom.
 applyPianoRoom(mix,rate,room);
 let peak=.001;for(const v of mix)peak=Math.max(peak,Math.abs(v));const gain=Math.min(3,.88/peak),buffer=new ArrayBuffer(44+length*4),d=new DataView(buffer),str=(i,s)=>{for(let j=0;j<s.length;j++)d.setUint8(i+j,s.charCodeAt(j));};
 str(0,'RIFF');d.setUint32(4,buffer.byteLength-8,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,length*4,true);
 for(let i=0;i<mix.length;i++)d.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,mix[i]*gain))*32767),true);
 return buffer;
}
