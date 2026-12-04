export const ANALYSIS_VERSION=14;
export const PROFILES={balanced:{onset:.50,frame:.34,minFrames:6,minDuration:.065,minStrength:.10,inferOnsets:false,melodia:false,repeatOnset:.56},clean:{onset:.58,frame:.40,minFrames:6,minDuration:.095,minStrength:.16,inferOnsets:false,melodia:false,repeatOnset:.70},detailed:{onset:.25,frame:.25,minFrames:4,minDuration:.035,minStrength:0,inferOnsets:true,melodia:true,repeatOnset:.32}};
export function refineNotes(notes,profile='balanced'){const p=PROFILES[profile]||PROFILES.balanced,result=[],previous=new Map();for(const note of [...notes].sort((a,b)=>a.start-b.start||a.midi-b.midi)){if(note.end-note.start<p.minDuration||note.velocity<p.minStrength)continue;const n={...note},last=previous.get(n.midi);if(last&&last.end>n.start){if(n.start-last.start<.025){last.end=Math.max(last.end,n.end);last.velocity=Math.max(last.velocity,n.velocity);continue;}last.end=n.start;}result.push(n);previous.set(n.midi,n);}return result.filter(n=>n.end-n.start>=.025);}
export function keyboardRange(notes,focused){if(!focused||!notes.length)return focused?[48,84]:[21,108];let low=108,high=21;for(const n of notes){low=Math.min(low,n.midi);high=Math.max(high,n.midi);}let lo=Math.max(21,Math.floor(low/12)*12),hi=Math.min(108,Math.floor(high/12)*12+12);if(hi-lo<35){lo=Math.max(21,Math.min(lo,hi-36));lo=Math.max(21,Math.floor(lo/12)*12);hi=Math.min(108,Math.max(hi,lo+36));}while([1,3,6,8,10].includes(lo%12)&&lo>21)lo--;while([1,3,6,8,10].includes(hi%12)&&hi<108)hi++;return [lo,hi];}
export function notePosition(n,t,hit,ahead){const scale=hit/ahead;return {top:Math.max(0,hit-(n.end-t)*scale),bottom:Math.min(hit,hit-(n.start-t)*scale),active:n.start<=t&&t<n.end};}

// Three-octave view centered on the song's typical register. Manual octave
// changes preserve a fixed pitch-to-x mapping until the user moves the range.
export function zoomKeyboardRange(notes,offset=0){const pitches=notes.map(n=>n.midi).sort((a,b)=>a-b),center=pitches.length?pitches[Math.floor(pitches.length/2)]:60;const lo=Math.max(21,Math.min(72,Math.floor((center-18)/12)*12+12*offset));return [lo,Math.min(108,lo+36)];}

/** Fixed, activity-centered portrait range. Widen to four octaves if three
 * would hide too many detected notes. Never move keys automatically mid-song. */
export function portraitKeyboardRange(notes,offset=0){
 const pitches=notes.map(n=>n.midi).filter(m=>Number.isInteger(m)&&m>=21&&m<=108).sort((a,b)=>a-b);
 if(!pitches.length)return zoomKeyboardRange([],offset);
 const median=pitches[Math.floor(pitches.length/2)];
 function best(span){let result=null;for(const lo of [21,24,36,48,60,72,84].filter(v=>v+span<=108)){const hi=lo+span,count=pitches.reduce((sum,p)=>sum+(p>=lo&&p<=hi?1:0),0),distance=Math.abs((lo+hi)/2-median);if(!result||count>result.count||(count===result.count&&distance<result.distance))result={lo,hi,count,distance};}return result;}
 let r=best(36);if(r.count/pitches.length<.85)r=best(48);
 const span=r.hi-r.lo,lo=Math.max(21,Math.min(108-span,r.lo+offset*12));
 return [lo,lo+span];
}

// Basic Pitch predicts onset probability separately from sustained energy.
// Check a narrow neighborhood of the actual frame, never snap notes to a beat.
// A contiguous fragment without a new onset is not a second physical attack.
export function consolidateFrameEvents(events,onsets,profile='balanced'){
 const p=PROFILES[profile]||PROFILES.balanced,groups=new Map(),out=[];
 for(const e of events){if(!Number.isFinite(e.startFrame)||!Number.isFinite(e.durationFrames)||e.durationFrames<=0)continue;
  const col=e.pitchMidi-21;let strength=0,peak=e.startFrame;for(let i=Math.max(0,e.startFrame-2);i<=Math.min(onsets.length-1,e.startFrame+2);i++){const v=onsets[i]?.[col]||0;if(v>strength){strength=v;peak=i;}}
  const n={...e,onsetConfidence:strength,onsetFrame:peak,retrigger:false};if(!groups.has(n.pitchMidi))groups.set(n.pitchMidi,[]);groups.get(n.pitchMidi).push(n);
 }
 for(const group of groups.values()){
  group.sort((a,b)=>a.startFrame-b.startFrame||b.durationFrames-a.durationFrames);let last=null;
  for(const n of group){const end=n.startFrame+n.durationFrames;
   if(last){const prevEnd=last.startFrame+last.durationFrames,gap=n.startFrame-prevEnd,age=n.startFrame-last.startFrame;
    const newAttack=n.onsetConfidence>=p.repeatOnset&&n.onsetFrame-last.onsetFrame>=3;
    // For touching fragments, merge only if there is no independent onset
    // and either a short preceding note or a weak continuation. Preserve rests.
    if(age>=0&&gap<=1&&gap>=-Math.max(last.durationFrames,n.durationFrames)&&!newAttack&&(age<=12||(n.onsetConfidence<p.repeatOnset*.55&&age<=22))){last.durationFrames=Math.max(prevEnd,end)-last.startFrame;last.amplitude=Math.max(last.amplitude,n.amplitude);continue;}
    n.retrigger=newAttack;
    if(prevEnd>n.startFrame)last.durationFrames=Math.max(1,n.startFrame-last.startFrame);
   }
   out.push(n);last=n;
  }
 }
 return out.sort((a,b)=>a.startFrame-b.startFrame||a.pitchMidi-b.pitchMidi);
}

// Recovery is a second chance for genuine notes, not an inferred-onset mode.
// A real model onset AND sustained frame evidence must agree. Very short
// attacks need stronger evidence; never use note count or chord size as a cap.
export function allowRecoveryCandidate(n,profile='balanced'){
 const clean=profile==='clean',onset=n.onsetConfidence,frames=n.frameSupport,length=n.end-n.start;
 if(!Number.isFinite(onset)||!Number.isFinite(frames)||!Number.isFinite(length))return false;
 if(onset<(clean?.62:.50)||frames<(clean?.40:.32))return false;
 if(length<(clean?.11:.085))return onset>=(clean?.86:.78)&&frames>=(clean?.53:.44);
 if(n.retrigger&&onset<(clean?.82:.74))return false;
 return onset>=(clean?.74:.65)||frames>=(clean?.58:.50);
}
