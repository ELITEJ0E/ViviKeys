// Source-audio corroboration, independent of the Basic Pitch onset classifier.
// This is a conservative spectral test, not instrument source separation.
const hz=m=>440*2**((m-69)/12);
const windows=new Map();
function window(n){if(!windows.has(n))windows.set(n,Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(n-1))));return windows.get(n);}
export function pitchEnergy(samples,rate,midi,center,seconds){
 const size=Math.max(32,Math.round(seconds*rate)),w=window(size),offset=Math.round(center*rate)-Math.floor(size/2),f=hz(midi),c=2*Math.cos(2*Math.PI*f/rate);
 let q1=0,q2=0;for(let i=0;i<size;i++){const q=(samples[offset+i]||0)*w[i]+c*q1-q2;q2=q1;q1=q;}
 return Math.sqrt(Math.max(0,q1*q1+q2*q2-c*q1*q2))*4/size;
}
export function measureAttack(samples,rate,n){
 const f=hz(n.midi),span=Math.max(.044,Math.min(.095,9/f)),s=n.start;
 const pre1=pitchEnergy(samples,rate,n.midi,s-span*.65,span),pre2=pitchEnergy(samples,rate,n.midi,s-span*1.45,span);
 const post1=pitchEnergy(samples,rate,n.midi,s+span*.6,span),post2=pitchEnergy(samples,rate,n.midi,s+span*1.3,span);
 // The immediate pre-attack window must retain a real quiet gap; a
 // longer historical window may include the previous physical strike.
 const before=pre1,after=Math.max(post1,post2);
 const local=Math.max(.075,Math.min(.17,15/f)),center=s+Math.min(.09,Math.max(.025,(n.end-s)*.5));
 const fundamental=pitchEnergy(samples,rate,n.midi,center,local);
 const neighbors=Math.max(pitchEnergy(samples,rate,n.midi-1,center,local),pitchEnergy(samples,rate,n.midi+1,center,local));
 return {before,prior:pre2,after,rise:after/Math.max(.000035,before),prominence:fundamental/Math.max(.000035,neighbors),fundamental};
}
export function isSilentCandidate(samples,rate,n){
 const start=Math.max(0,Math.floor((n.start-.02)*rate)),end=Math.min(samples.length,Math.ceil((n.end+.02)*rate));
 if(end<=start)return false;
 for(let i=start;i<end;i++)if(Math.abs(samples[i])>1e-5)return false;
 return true;
}
export const EVIDENCE_PROFILES={
 balanced:{rise:1.25,minAttack:.00012,maxGap:.030,harmonicProminence:1.12,harmonicVelocity:.38},
 clean:{rise:1.55,minAttack:.00018,maxGap:.045,harmonicProminence:1.30,harmonicVelocity:.60}
};
export function verifyPitchEvents(notes,samples,rate,profile='balanced',measure=measureAttack){
 if(profile==='detailed')return {notes:notes.map(n=>({...n})),diagnostics:{input:notes.length,merged:0,rejected:0,confirmed:0,silent:0}};
 const p=EVIDENCE_PROFILES[profile]||EVIDENCE_PROFILES.balanced,ordered=[...notes].sort((a,b)=>a.start-b.start||a.midi-b.midi),groups=new Map(),out=[],diagnostics={input:notes.length,merged:0,rejected:0,confirmed:0,silent:0};
 // Index lower candidates by pitch; cursors advance as the song progresses.
 const candidates=new Map(),cursors=new Map();for(const n of ordered){if(!candidates.has(n.midi))candidates.set(n.midi,[]);candidates.get(n.midi).push(n);}
 function lowerHarmonic(n){for(const interval of [12,19,24,28,31]){const pitch=n.midi-interval,list=candidates.get(pitch);if(!list)continue;let i=cursors.get(pitch)||0;while(i<list.length&&list[i].end<n.start-.04)i++;cursors.set(pitch,i);for(let j=i;j<list.length&&list[j].start<=n.start+.045;j++){const low=list[j];if(low.end>=n.start-.04&&low.velocity>=n.velocity*.85)return true;}}return false;}
 for(const note of ordered){
  const n={...note};if(isSilentCandidate(samples,rate,n)){diagnostics.silent++;continue;}const e=measure(samples,rate,n),last=groups.get(n.midi);
  // A confidently distinct model onset can be masked by a sustaining piano
  // string. Require actual pitch energy and a modest independent increase;
  // do not accept a model onset alone or simply a drum transient.
  const independentModelAttack=n.retrigger===true&&n.onsetConfidence>=(profile==='clean'?.80:.72)&&e.after>=p.minAttack*2&&e.rise>=(profile==='clean'?1.18:1.10)&&e.prominence>=(profile==='clean'?1.20:1.08);
  const hasAttack=e.after>=p.minAttack&&e.rise>=p.rise||independentModelAttack;
  const contiguous=last&&n.start-last.end<=p.maxGap&&n.start>=last.start;
  // A held pitch may be repeatedly marked by drum/accompaniment pulses.
  // Chain continuations only while there is no independent pitch attack.
  if(contiguous&&!hasAttack){last.end=Math.max(last.end,n.end);last.velocity=Math.max(last.velocity,n.velocity);diagnostics.merged++;continue;}
  if(last&&last.end>n.start)last.end=n.start;
  // Only reject weak, spectrally ambiguous candidates that can be explained
  // by a concurrent lower harmonic. Never reject a pitch merely for being
  // frequent, being D4, or occurring as part of a chord.
  if(n.midi>=48&&n.velocity<=p.harmonicVelocity&&!hasAttack&&e.prominence<p.harmonicProminence&&lowerHarmonic(n)){diagnostics.rejected++;continue;}
  n.retrigger=!!(last&&hasAttack);n.attackRise=Number.isFinite(e.rise)?Math.min(100,e.rise):100;
  if(hasAttack)diagnostics.confirmed++;
  groups.set(n.midi,n);out.push(n);
 }
 return {notes:out.filter(n=>n.end-n.start>=.025),diagnostics};
}

// Recover overlooked model candidates only if the original waveform independently
// supports a fresh pitch attack. Avoid inventing notes from an FFT peak alone.
// Same-pitch continuations and concurrent lower harmonics are not new keys.
export function recoverPitchEvents(verified,candidates,samples,rate,profile='balanced',measure=measureAttack){
 const result=verified.notes.map(n=>({...n})),diagnostics={...verified.diagnostics,recovered:0};
 if(profile==='detailed'||!candidates?.length)return {notes:result,diagnostics};
 const clean=profile==='clean',byPitch=new Map();
 function add(n){if(!byPitch.has(n.midi))byPitch.set(n.midi,[]);byPitch.get(n.midi).push(n);}
 result.forEach(add);
 for(const c of [...candidates].sort((a,b)=>a.start-b.start||a.midi-b.midi)){
  if(c.end-c.start<(clean?.075:.05)||c.velocity<(clean?.12:.075))continue;
  const same=byPitch.get(c.midi)||[];
  if(same.some(n=>Math.abs(n.start-c.start)<.065||Math.min(n.end,c.end)-Math.max(n.start,c.start)>.025))continue;
  if(isSilentCandidate(samples,rate,c))continue;
  const e=measure(samples,rate,c),rise=clean?1.7:1.45;
  if(e.rise<rise||e.after<(clean?.00025:.00015)||e.prominence<(clean?1.38:1.2))continue;
  // A newly struck lower note can explain a coincident upper harmonic. Require
  // stronger model velocity and pitch prominence in that ambiguous case.
  let harmonic=false;
  for(const interval of [12,19,24,28,31]){
   const lower=byPitch.get(c.midi-interval)||[];
   if(lower.some(n=>Math.abs(n.start-c.start)<.065&&n.velocity>=c.velocity*.9)){harmonic=true;break;}
  }
  if(harmonic&&(c.velocity<.65||e.prominence<2.2))continue;
  const n={...c,retrigger:true,attackRise:Math.min(100,e.rise),recovered:true};add(n);result.push(n);diagnostics.recovered++;
 }
 return {notes:result.sort((a,b)=>a.start-b.start||a.midi-b.midi),diagnostics};
}
