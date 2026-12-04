import {outputToNotesPoly,noteFramesToTime} from '@spotify/basic-pitch';
import {normalizeNotes} from './music.js';
import {PROFILES,refineNotes,consolidateFrameEvents,allowRecoveryCandidate} from './transcription.js';
import {measureAttack,verifyPitchEvents,recoverPitchEvents,suppressPitchFragments,mergeSustainedReattacks,auditPitchCandidates,suppressEchoNotes} from './pitchEvidence.js';
const rows=(packed,cols)=>Array.from({length:packed.length/cols},(_,i)=>Array.from(packed.subarray(i*cols,(i+1)*cols)));
export function decodeNotes({frames,onsets,cols=88,samples,rate=22050,duration,profile}){
 const settings=PROFILES[profile]||PROFILES.balanced,modelFrames=rows(frames,cols),modelOnsets=rows(onsets,cols);
 const decode=(onset,frame,min,infer,melodia)=>outputToNotesPoly(modelFrames.map(r=>r.slice()),modelOnsets.map(r=>r.slice()),onset,frame,min,infer,null,null,melodia);
 function timed(events,mode){
  const consolidated=consolidateFrameEvents(events,modelOnsets,mode);
  const times=noteFramesToTime(consolidated).map((n,i)=>{
   const event=consolidated[i],col=event.pitchMidi-21,begin=Math.max(0,event.startFrame),end=Math.min(modelFrames.length,begin+event.durationFrames);let sum=0;
   for(let j=begin;j<end;j++)sum+=modelFrames[j]?.[col]||0;
   return {...n,onsetConfidence:event.onsetConfidence,retrigger:event.retrigger,frameSupport:sum/Math.max(1,end-begin)};
  });
  const evidence=new Map(times.map(n=>[n.pitchMidi+':'+Math.max(0,n.startTimeSeconds),n]));
  return normalizeNotes(times,duration).map(n=>{const e=evidence.get(n.midi+':'+n.start);return {...n,onsetConfidence:e?.onsetConfidence,retrigger:e?.retrigger,frameSupport:e?.frameSupport};});
 }
 const notes=refineNotes(timed(decode(settings.onset,settings.frame,settings.minFrames,settings.inferOnsets,settings.melodia),profile),profile);
 if(profile==='detailed')return verifyPitchEvents(notes,samples,rate,profile);
 // The global Melodia search repeatedly scans the entire matrix. Use a
 // bounded onset-driven recovery pass instead of that second global scan.
 const recovery=timed(decode(profile==='clean'?.45:.36,profile==='clean'?.32:.28,profile==='clean'?5:4,false,false),'detailed').filter(n=>allowRecoveryCandidate(n,profile));
 const cache=new Map(),measure=(wave,hz,n)=>{const key=n.midi+':'+n.start+':'+n.end;let e=cache.get(key);if(!e){e=measureAttack(wave,hz,n);cache.set(key,e);}return e;};
 const recovered=recoverPitchEvents(verifyPitchEvents(notes,samples,rate,profile,measure),recovery,samples,rate,profile,measure);
 const audited=mergeSustainedReattacks(suppressPitchFragments(auditPitchCandidates(recovered,samples,rate,profile,measure),samples,rate,profile,measure),samples,rate,profile);
 return suppressEchoNotes(audited,samples,rate,profile,measure);
}
