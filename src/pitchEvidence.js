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
 const pre1=pitchEnergy(samples,rate,n.midi,s-span*.65,span);
 const post1=pitchEnergy(samples,rate,n.midi,s+span*.6,span),post2=pitchEnergy(samples,rate,n.midi,s+span*1.3,span);
 // The immediate pre-attack window must retain a real quiet gap; a
 // longer historical window may include the previous physical strike.
 const before=pre1,after=Math.max(post1,post2);
 const local=Math.max(.075,Math.min(.17,15/f)),center=s+Math.min(.09,Math.max(.025,(n.end-s)*.5));
 const fundamental=pitchEnergy(samples,rate,n.midi,center,local);
 const neighbors=Math.max(pitchEnergy(samples,rate,n.midi-1,center,local),pitchEnergy(samples,rate,n.midi+1,center,local));
 // Broadband noise may show a transient in every pitch bin. Compare the
 // candidate to total local energy and require pitch concentration over time.
 const begin=Math.max(0,Math.round((center-local/2)*rate)),end=Math.min(samples.length,Math.round((center+local/2)*rate));let power=0;
 for(let i=begin;i<end;i++){const v=samples[i];power+=v*v;}
 const rms=Math.sqrt(power/Math.max(1,end-begin));
 const laterCenter=s+Math.max(.025,Math.min(n.end-s-.015,(n.end-s)*.72));
 const later=pitchEnergy(samples,rate,n.midi,laterCenter,Math.min(local,Math.max(.045,(n.end-s)*.8)));
 return {before,after,rise:after/Math.max(.000035,before),prominence:fundamental/Math.max(.000035,neighbors),fundamental,tonality:fundamental/Math.max(.000035,rms),persistence:later/Math.max(.000035,fundamental)};
}
export function isSilentCandidate(samples,rate,n){
 const start=Math.max(0,Math.floor((n.start-.02)*rate)),end=Math.min(samples.length,Math.ceil((n.end+.02)*rate));
 if(end<=start)return false;
 for(let i=start;i<end;i++)if(Math.abs(samples[i])>1e-5)return false;
 return true;
}
export const EVIDENCE_PROFILES={
 balanced:{rise:1.25,minAttack:.00012,maxGap:.030,harmonicProminence:1.12,harmonicVelocity:.48,noiseTonality:.085,noiseProminence:1.20},
 clean:{rise:1.55,minAttack:.00018,maxGap:.045,harmonicProminence:1.30,harmonicVelocity:.60,noiseTonality:.12,noiseProminence:1.38}
};
export function verifyPitchEvents(notes,samples,rate,profile='balanced',measure=measureAttack){
 if(profile==='detailed')return {notes:notes.map(n=>({...n})),diagnostics:{input:notes.length,merged:0,rejected:0,confirmed:0,silent:0}};
 const p=EVIDENCE_PROFILES[profile]||EVIDENCE_PROFILES.balanced,ordered=[...notes].sort((a,b)=>a.start-b.start||a.midi-b.midi),groups=new Map(),out=[],diagnostics={input:notes.length,merged:0,rejected:0,confirmed:0,silent:0,noise:0,overtones:0};
 // Index lower candidates by pitch; cursors advance as the song progresses.
 const candidates=new Map(),cursors=new Map();for(const n of ordered){if(!candidates.has(n.midi))candidates.set(n.midi,[]);candidates.get(n.midi).push(n);}
 function lowerHarmonic(n){for(const interval of [12,19,24,28,31]){const pitch=n.midi-interval,list=candidates.get(pitch);if(!list)continue;let i=cursors.get(pitch)||0;while(i<list.length&&list[i].end<n.start-.04)i++;cursors.set(pitch,i);for(let j=i;j<list.length&&list[j].start<=n.start+.045;j++){const low=list[j];if(low.end>=n.start-.04&&low.velocity>=n.velocity*.85)return low;}}return null;}
 for(const note of ordered){
  const n={...note};if(isSilentCandidate(samples,rate,n)){diagnostics.silent++;continue;}const e=measure(samples,rate,n),last=groups.get(n.midi);
  // A confidently distinct model onset can be masked by a sustaining piano
  // string. Require actual pitch energy and a modest independent increase;
  // do not accept a model onset alone or simply a drum transient.
  const independentModelAttack=n.retrigger===true&&n.onsetConfidence>=(profile==='clean'?.80:.72)&&e.after>=p.minAttack*2&&e.rise>=(profile==='clean'?1.18:1.10)&&e.prominence>=(profile==='clean'?1.20:1.08);
  const hasAttack=e.after>=p.minAttack&&e.rise>=p.rise||independentModelAttack;
  const contiguous=last&&n.start-last.end<=p.maxGap&&n.start>=last.start;
  const weakOnset=(n.onsetConfidence??0)<(profile==='clean'?.70:.57);
  const broad=Number.isFinite(e.tonality)&&e.tonality<p.noiseTonality&&e.prominence<p.noiseProminence;
  const transient=Number.isFinite(e.persistence)&&e.persistence<.26;
  // Never classify a real sustained, concentrated pitch as noise merely
  // because it is quiet; require multiple independent signs of ambiguity.
  if(!contiguous&&weakOnset&&broad&&(transient||n.velocity<(profile==='clean'?.58:.42))){diagnostics.noise++;continue;}
  // A held pitch may be repeatedly marked by drum/accompaniment pulses.
  // Chain continuations only while there is no independent pitch attack.
  if(contiguous&&!hasAttack){last.end=Math.max(last.end,n.end);last.velocity=Math.max(last.velocity,n.velocity);diagnostics.merged++;continue;}
  // Only reject weak, spectrally ambiguous candidates that can be explained
  // by a concurrent lower harmonic. Never reject a pitch merely for being
  // frequent, being D4, or occurring as part of a chord.
  const low=n.midi>=48&&n.velocity<=p.harmonicVelocity?lowerHarmonic(n):null;
  if(low&&!hasAttack&&e.prominence<p.harmonicProminence){diagnostics.rejected++;continue;}
  // A lower note's partial can itself have a strong spectral peak and rise.
  // Weak, simultaneous upper candidates require independent model evidence
  // or a stronger fundamental before treating that partial as another key.
  if(low&&samples.length&&weakOnset&&n.onsetConfidence!=null&&n.onsetConfidence<(profile==='clean'?.52:.40)&&Math.abs(low.start-n.start)<.045&&n.velocity<low.velocity*.76){
   const center=n.start+Math.min(.09,Math.max(.025,(n.end-n.start)*.5)),fund=pitchEnergy(samples,rate,low.midi,center,.12);
   if(Number.isFinite(e.fundamental)&&fund>e.fundamental*(profile==='clean'?2.4:3.2)){diagnostics.overtones++;continue;}
  }
  if(last&&last.end>n.start)last.end=n.start;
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
  if(c.end-c.start<(clean?.075:.035)||c.velocity<(clean?.12:.055))continue;
  const same=byPitch.get(c.midi)||[];
  // A short, genuinely re-struck key can overlap a long predicted hold.
  // Near-identical onsets are duplicates. An overlapping independent attack
  // is allowed only with strong model onset evidence and later acoustic checks.
  const duplicate=same.some(n=>Math.abs(n.start-c.start)<(clean?.065:.042));
  const overlaps=same.filter(n=>Math.min(n.end,c.end)-Math.max(n.start,c.start)>.025);
  const repeat=!clean&&overlaps.length>0&&c.retrigger===true&&(c.onsetConfidence??0)>=.78&&overlaps.every(n=>n.start<c.start-.06);
  if(duplicate||overlaps.length&&!repeat)continue;
  if(isSilentCandidate(samples,rate,c))continue;
  const e=measure(samples,rate,c),rise=clean?1.7:1.45;
  const confident=!clean&&(c.onsetConfidence??0)>=.67&&(c.frameSupport??1)>=.26;
  // Quiet notes and short attacks can lack a large absolute amplitude or
  // a long stable fundamental. Lower those gates only when the model and
  // a concentrated, rising pitch agree; retain Clean's old strict gates.
  const supportedQuiet=confident&&e.rise>=1.20&&e.after>=.000065&&e.prominence>=1.10&&Number.isFinite(e.tonality)&&e.tonality>=.13;
  if(!supportedQuiet&&(e.rise<rise||e.after<(clean?.00025:.00015)||e.prominence<(clean?1.38:1.2)))continue;
  if(repeat&&(!supportedQuiet||e.rise<1.25))continue;
  if(Number.isFinite(e.tonality)&&e.tonality<(clean?.14:.10)&&((c.onsetConfidence??0)<.62||e.persistence<.4))continue;
  if(Number.isFinite(e.persistence)&&e.persistence<.22&&(c.onsetConfidence??0)<.55)continue;
  // A newly struck lower note can explain a coincident upper harmonic. Require
  // stronger model velocity and pitch prominence in that ambiguous case.
  let harmonic=false;
  for(const interval of [12,19,24,28,31]){
   const lower=byPitch.get(c.midi-interval)||[];
   if(lower.some(n=>Math.abs(n.start-c.start)<.065&&n.velocity>=c.velocity*.9)){harmonic=true;break;}
  }
  if(harmonic&&(c.velocity<.65||e.prominence<2.2)&&!(confident&&c.onsetConfidence>=.85&&e.prominence>=1.55&&e.rise>=1.65&&e.tonality>=.15))continue;
  if(repeat)for(const old of overlaps)old.end=Math.min(old.end,c.start);
  const n={...c,retrigger:true,attackRise:Math.min(100,e.rise),recovered:true};add(n);result.push(n);diagnostics.recovered++;
 }
 return {notes:result.sort((a,b)=>a.start-b.start||a.midi-b.midi),diagnostics};
}

export function suppressPitchFragments(verified,samples,rate,profile='balanced',measure=measureAttack){
 if(profile==='detailed'||!samples.length)return verified;
 const clean=profile==='clean',notes=verified.notes.map(n=>({...n})).sort((a,b)=>a.start-b.start||a.midi-b.midi),diagnostics={...verified.diagnostics,fragments:0,restrikes:0};
 const groups=new Map();for(const n of notes){if(!groups.has(n.midi))groups.set(n.midi,[]);groups.get(n.midi).push(n);}
 const removed=new Set();
 for(const n of notes){
  const length=n.end-n.start;if(length>(clean?.20:.135))continue;
  const nearby=[...(groups.get(n.midi-1)||[]),...(groups.get(n.midi+1)||[])].filter(x=>x.start<n.end+.045&&x.end>n.start-.045&&!removed.has(x));
  if(!nearby.length)continue;
  const e=measure(samples,rate,n),confidence=n.onsetConfidence??0;
  // A vocal slide, leakage or short spectral fragment next to a stronger
  // stable note is not necessarily a new piano key. Confirm the competing
  // pitch at two positions, not just a single local spectrum.
  if(confidence>=(clean?.84:.90)&&e.rise>=1.6&&e.prominence>=1.15)continue;
  for(const other of nearby){
   if(other.end-other.start<length*1.45||other.velocity<n.velocity*.95)continue;
   const t1=n.start+length*.30,t2=n.start+length*.72,span=Math.max(.075,Math.min(.16,15/hz(n.midi)));
   const a1=pitchEnergy(samples,rate,n.midi,t1,span),a2=pitchEnergy(samples,rate,n.midi,t2,span);
   const b1=pitchEnergy(samples,rate,other.midi,t1,span),b2=pitchEnergy(samples,rate,other.midi,t2,span),ratio=clean?1.22:1.42;
   if(b1>a1*ratio&&b2>a2*ratio&&e.prominence<(clean?1.12:1.0)&&(!(e.rise>=1.65&&e.tonality>=.18)||confidence<(clean?.60:.48))){removed.add(n);diagnostics.fragments++;break;}
  }
 }
 // Merge close same-key fragments only when waveform energy never drops
 // enough to support a new hammer strike and model onset is not independent.
 for(const group of groups.values()){
  let previous=null;
  for(const n of group){if(removed.has(n))continue;
   if(previous&&n.start-previous.end<=(clean?.055:.035)&&n.start-previous.end>=-.005&&n.start-previous.start<=(clean?.20:.16)){
    const e=measure(samples,rate,n),confidence=n.onsetConfidence??0;
    const strong=confidence>=(clean?.78:.73)&&e.rise>=1.20&&e.prominence>=1.08;
    if(!strong&&e.before>=e.after*.78&&e.rise<1.28){previous.end=Math.max(previous.end,n.end);previous.velocity=Math.max(previous.velocity,n.velocity);removed.add(n);diagnostics.restrikes++;continue;}
   }
   previous=n;
  }
 }
 return {notes:notes.filter(n=>!removed.has(n)),diagnostics};
}

// A vibrato or changing vocal vowel can repeatedly cross a single fixed
// frequency bin even while the same note is sounding. Track the fundamental
// and its partials over a small pitch band; a true piano re-strike needs an
// audible release or independent attack, not a new model peak alone.
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
export function reattackEvidence(samples,rate,previous,n,clean=false){
 const span=Math.max(.04,Math.min(.075,10/hz(n.midi))),s=n.start;
 const points=[];for(let i=-6;i<=6;i++){
  const center=s+i*.015;let fundamental=0,upper=0;
  for(let h=1;h<=4;h++){
   if(h*hz(n.midi)*1.04>=rate/2)break;
   let power=0;for(const offset of [-.65,0,.65])power=Math.max(power,pitchEnergy(samples,rate,n.midi+12*Math.log2(h)+offset,center,span));
   if(h===1)fundamental=power;else upper+=power*power;
  }
  upper=Math.sqrt(upper);points.push({fundamental,upper,total:Math.hypot(fundamental,upper)});
 }
 const pre=median(points.slice(0,4).map(x=>x.total)),post=median(points.slice(8,12).map(x=>x.total)),valley=Math.min(...points.slice(3,8).map(x=>x.total)),preUpper=median(points.slice(0,4).map(x=>x.upper)),postUpper=Math.max(...points.slice(6,10).map(x=>x.upper));
 const baseline=Math.min(pre,post),confidence=n.onsetConfidence??0;
 const release=baseline>.0001&&valley<baseline*(clean?.25:.30);
 const abrupt=Math.max(...[4,5,6,7].map(i=>points[i+1].total/Math.max(.00005,points[i-1].total)));
 const attack=confidence>=(clean?.80:.72)&&abrupt>=1.45&&((post>=pre*1.75&&post>.0002)||(postUpper>=Math.max(preUpper*2.3,.00012)&&postUpper>=post*.22&&post>=pre*1.12));
 return {independent:release||attack,pre,post,valley,ratio:valley/Math.max(.000001,baseline),preUpper,postUpper,abrupt,release,attack};
}
export function mergeSustainedReattacks(verified,samples,rate,profile='balanced'){
 if(profile==='detailed'||!samples.length)return verified;
 const clean=profile==='clean',diagnostics={...verified.diagnostics,sustained:0},groups=new Map(),out=[];
 for(const n of [...verified.notes].sort((a,b)=>a.start-b.start||a.midi-b.midi)){
  const note={...n},previous=groups.get(note.midi);
  // Keep actual rests and other pitches untouched. Check every contiguous
  // same-pitch boundary, even if the earlier note is already a long sustain
  // or the recovery pass labeled the next fragment a high-confidence strike.
  if(previous&&note.start-previous.end<=(clean?.055:.040)&&note.start-previous.end>=-.015){
   const evidence=reattackEvidence(samples,rate,previous,note,clean);
   if(!evidence.independent&&Math.min(evidence.pre,evidence.post)>.0001){
    previous.end=Math.max(previous.end,note.end);
    diagnostics.sustained++;continue;
   }
  }
  groups.set(note.midi,note);out.push(note);
 }
 return {notes:out,diagnostics};
}


// Final source-evidence audit, AFTER recovery. A high neural onset score
// cannot by itself establish that a separate musical key was played.
// Measure multiple positions and compare with nearby pitch energy, so a
// single transient or an unrelated loud drum cannot validate a whole note.
export function pitchSupport(samples,rate,n){
 const duration=n.end-n.start,span=Math.max(.065,Math.min(.19,17/hz(n.midi),duration*.9));
 const positions=[.24,.50,.76],points=[];
 for(const fraction of positions){
  const t=n.start+duration*fraction;
  const own=Math.max(...[-.25,0,.25].map(d=>pitchEnergy(samples,rate,n.midi+d,t,span)));
  const rival=Math.max(...[-2,-1,1,2].map(d=>pitchEnergy(samples,rate,n.midi+d,t,span)));
  let power=0,count=0;for(let i=Math.max(0,Math.floor((t-span/2)*rate));i<Math.min(samples.length,Math.ceil((t+span/2)*rate));i++){power+=samples[i]*samples[i];count++;}
  const rms=Math.sqrt(power/Math.max(1,count));
  points.push({own,rival,tonality:own/Math.max(.000015,rms),contrast:own/Math.max(.000015,rival)});
 }
 return {points,tonality:median(points.map(p=>p.tonality)),contrast:median(points.map(p=>p.contrast)),energy:median(points.map(p=>p.own))};
}

// An upper partial shares the lower note's time envelope. An independently
// played octave/interval often has a different attack or decay. Require
// concordant weak candidate evidence before discarding an ambiguous partial.
function sharedHarmonic(samples,rate,low,high,clean){
 const a=Math.max(low.start,high.start),b=Math.min(low.end,high.end);
 if(b-a<.09||b-a<(high.end-high.start)*.65)return false;
 const span=Math.min(.15,Math.max(.075,12/hz(low.midi)),(b-a)*.65);
 const ratios=[],lowLevels=[],highLevels=[];
 for(const q of [.18,.34,.50,.66,.82]){
  const t=a+(b-a)*q,l=pitchEnergy(samples,rate,low.midi,t,span),h=pitchEnergy(samples,rate,high.midi,t,span);
  if(l<.00007||h<.000025)continue;
  ratios.push(h/l);lowLevels.push(l);highLevels.push(h);
 }
 if(ratios.length<4)return false;
 const typical=median(ratios),spread=median(ratios.map(x=>Math.abs(x-typical)))/Math.max(.00001,typical);
 // Do not delete a strong or independently articulated upper note. The
 // audio alone cannot disambiguate every perfectly synchronized octave.
 const confidence=high.onsetConfidence??0;
 return typical<(clean?.60:.42)&&spread<(clean?.26:.19)&&high.onsetConfidence!=null&&confidence<(clean?.76:.60)
  &&high.velocity<low.velocity*(clean?.85:.70);
}

export function auditPitchCandidates(verified,samples,rate,profile='balanced',measure=measureAttack){
 if(profile==='detailed'||!samples.length)return verified;
 const clean=profile==='clean',notes=[...verified.notes].sort((a,b)=>a.start-b.start||a.midi-b.midi),diagnostics={...verified.diagnostics,unsupported:0,sharedPartials:0},out=[];
 const active=new Map();
 for(const n of notes){
  const s=pitchSupport(samples,rate,n),e=measure(samples,rate,n),confidence=n.onsetConfidence??0,frames=n.frameSupport??1;
  // Low bass requires more time to resolve. Use only a strong absence of
  // evidence there rather than penalizing the expected broad spectral peak.
  const bass=n.midi<45,short=n.end-n.start<.11;
  const noPitch=s.energy<.000025||(s.tonality<(bass?.018:clean?.075:.05)&&s.contrast<(bass?.55:clean?.92:.78));
  const inconsistent=!bass&&s.points.filter(p=>p.tonality>=(clean?.11:.075)&&p.contrast>=(clean?1.0:.88)).length<2;
  const weakModel=confidence<(clean?.74:.60)||frames<(clean?.43:.34);
  const independent=e.rise>=1.55&&e.prominence>=1.15&&s.tonality>=.10;
  if(noPitch||(!bass&&inconsistent&&weakModel&&!independent&&(short||n.recovered||n.velocity<(clean?.5:.34)))){
   diagnostics.unsupported++;continue;
  }
  let harmonic=false;
  if(n.midi>=48&&confidence<(clean?.76:.60)){
   for(const interval of [12,19,24,28,31]){
    const candidates=active.get(n.midi-interval)||[];
    // Notes in this list are only the surviving lower-pitch events.
    for(let i=candidates.length-1;i>=0;i--){
     const low=candidates[i];if(low.end<n.start+.065)break;
     if(low.start>n.start+.035||Math.abs(low.start-n.start)>.028)continue;
     if(sharedHarmonic(samples,rate,low,n,clean)){harmonic=true;break;}
    }
    if(harmonic)break;
   }
  }
  if(harmonic){diagnostics.sharedPartials++;continue;}
  if(!active.has(n.midi))active.set(n.midi,[]);const list=active.get(n.midi);
  // Bound the active history per key; canonical notes do not overlap.
  while(list.length&&list[0].end<n.start-.20)list.shift();
  list.push(n);out.push(n);
 }
 return {notes:out,diagnostics};
}


// Detect a quiet delayed COPY, not just a recurring pitch. Compare the
// original attack waveform with the later candidate at a small range of
// alignment offsets. A dynamic attack envelope plus consistent attenuation
// across multiple windows is required; a steady sinusoid is insufficient.
export function echoCopyEvidence(samples,rate,original,candidate,clean=false){
 const duration=Math.min(.16,original.end-original.start,candidate.end-candidate.start);
 if(duration<.065)return false;
 const stride=Math.max(1,Math.round(rate/5500)),pre=Math.round(rate*.018),count=Math.round((duration+.018)*rate),a=Math.round(original.start*rate)-pre,b=Math.round(candidate.start*rate)-pre;
 if(a<0||b<0||b+count>=samples.length||a+count>=samples.length)return false;
 // Use a simple high-pass difference to emphasize the attack rather than
 // the periodic fundamental. Correlation is phase-sensitive and signed.
 function compare(offset,detail=false){
  let aa=0,bb=0,ab=0;const parts=detail?Array.from({length:4},()=>[0,0,0]):null;
  for(let i=stride;i<count;i+=stride){
   const j=a+i,k=b+i+offset;if(k-stride<0||k>=samples.length)continue;
   const x=samples[j]-samples[j-stride],y=samples[k]-samples[k-stride];
   aa+=x*x;bb+=y*y;ab+=x*y;
   if(parts){const p=parts[Math.min(3,Math.floor(i/count*4))];p[0]+=x*x;p[1]+=y*y;p[2]+=x*y;}
  }
  return {correlation:ab/Math.sqrt(Math.max(1e-16,aa*bb)),gain:Math.sqrt(bb/Math.max(1e-16,aa)),parts};
 }
 const max=Math.round(rate*.022),step=Math.max(1,Math.round(rate*.0005));let best=-1,offset=0;
 for(let d=-max;d<=max;d+=step){const q=compare(d);if(q.correlation>best){best=q.correlation;offset=d;}}
 const coarse=offset;for(let d=coarse-step;d<=coarse+step;d++){const q=compare(d);if(q.correlation>best){best=q.correlation;offset=d;}}
 const r=compare(offset,true);
 if(r.correlation<(clean?.92:.95)||r.gain>(clean?.62:.48)||r.gain<.025)return false;
 const powers=r.parts.map(p=>p[0]),peak=Math.max(...powers);
 if(peak<1e-7||Math.min(...powers)>peak*.55)return false;
 const active=r.parts.filter(p=>p[0]>=peak*.09);
 if(active.length<2)return false;
 return active.every(([aa,bb,ab])=>ab/Math.sqrt(Math.max(1e-16,aa*bb))>=.84&&Math.abs(Math.sqrt(bb/Math.max(1e-16,aa))-r.gain)<=Math.max(.035,r.gain*.35));
}

export function suppressEchoNotes(verified,samples,rate,profile='balanced',measure=measureAttack){
 if(profile==='detailed'||!samples.length)return verified;
 const clean=profile==='clean',diagnostics={...verified.diagnostics,echoCopies:0,echoTails:0},history=new Map(),out=[];
 for(const n of [...verified.notes].sort((a,b)=>a.start-b.start||a.midi-b.midi)){
  const list=history.get(n.midi)||[],e=measure(samples,rate,n);
  while(list.length&&n.start-list[0].start>1.7)list.shift();
  let rejected=false;
  // Only earlier accepted notes can explain a delayed reflection. Do not
  // cascade rejection from already-rejected echoes or other pitches.
  for(let i=list.length-1,checked=0;i>=0&&checked<3;i--){
   const prev=list[i],lag=n.start-prev.start,gap=n.start-prev.end;
   if(lag<.085||gap<-.025||gap>1.05)continue;
   checked++;
   const old=measure(samples,rate,prev),ratio=e.after/Math.max(.000035,old.after);
   if(ratio<(clean?.78:.65)&&echoCopyEvidence(samples,rate,prev,n,clean)){diagnostics.echoCopies++;rejected=true;break;}
   // Diffuse reverberation may no longer correlate sample-for-sample. Only
   // suppress a weak later event in an existing decaying field if it has
   // no sharp independent attack, no clean release, and weak model evidence.
   const weak=(n.onsetConfidence??0)<(clean?.80:.68)&&(n.frameSupport??1)<(clean?.66:.54);
   if(gap>=-.015&&gap<.65&&weak&&ratio<(clean?.38:.25)&&e.before>e.after*.60&&e.rise<(clean?1.65:1.45)&&n.velocity<prev.velocity*(clean?.78:.65)){
    diagnostics.echoTails++;rejected=true;break;
   }
  }
  if(!rejected){list.push(n);history.set(n.midi,list);out.push(n);}
 }
 return {notes:out,diagnostics};
}
