import test from 'node:test';import assert from 'node:assert/strict';import {pitchEnergy,measureAttack,verifyPitchEvents,recoverPitchEvents,suppressPitchFragments,mergeSustainedReattacks,reattackEvidence,auditPitchCandidates,pitchSupport,suppressEchoNotes,echoCopyEvidence} from '../src/pitchEvidence.js';
const rate=22050,hz=m=>440*2**((m-69)/12),n=(midi,start,end,velocity=.7)=>({midi,start,end,velocity,hand:midi<60?'left':'right'});
function audio(tones,duration=2){return Float32Array.from({length:Math.round(rate*duration)},(_,i)=>{const t=i/rate;let v=0;for(const [m,start,end,a]of tones){if(t>=start&&t<end)v+=a*Math.min(1,(t-start)/.008,(end-t)/.008)*Math.sin(2*Math.PI*hz(m)*(t-start));}return v;});}
test('sustained D4 with changing bass is not repeatedly struck',()=>{const notes=[n(62,.1,.3),n(62,.3,.5),n(62,.5,.7),n(62,.7,.9),n(62,.9,1.1),n(53,.3,.5),n(53,.7,.9)];const wave=audio([[62,.1,1.1,.15],[53,.3,.5,.25],[53,.7,.9,.25]]);const result=verifyPitchEvents(notes,wave,rate,'clean');assert.equal(result.notes.filter(n=>n.midi===62).length,1);assert.equal(result.notes.find(n=>n.midi===62).end,1.1);assert.equal(result.diagnostics.merged,4);assert.equal(result.notes.filter(n=>n.midi===53).length,2);});
test('genuine D4 reattacks with a short release stay at original times',()=>{const notes=[n(62,.1,.35),n(62,.39,.7),n(62,.74,1.1)];const wave=audio([[62,.1,.34,.15],[62,.39,.69,.2],[62,.74,1.1,.2]]);const result=verifyPitchEvents(notes,wave,rate,'clean');assert.deepEqual(result.notes.map(n=>n.start),notes.map(n=>n.start));});
test('weak harmonic ambiguity is filtered only with corroborating lower note',()=>{const notes=[n(43,.1,.7,.8),n(62,.2,.5,.3),n(65,.2,.5,.3)];const measure=()=>({after:.01,rise:1.02,prominence:.9});const r=verifyPitchEvents(notes,[],rate,'clean',measure);assert.deepEqual(r.notes.map(n=>n.midi),[43,65]);assert.equal(r.diagnostics.rejected,1);assert.equal(verifyPitchEvents(notes,[],rate,'detailed',measure).notes.length,3);});
test('strong independent attack in a simultaneous octave is preserved',()=>{const notes=[n(50,.1,.6,.8),n(62,.1,.6,.3)];const r=verifyPitchEvents(notes,[],rate,'clean',()=>({after:.02,rise:3,prominence:1.1}));assert.equal(r.notes.length,2);});
test('pitch measurement responds to actual note and quiet background',()=>{const wave=audio([[62,.2,.8,.2]]);assert.ok(pitchEnergy(wave,rate,62,.5,.12)>pitchEnergy(wave,rate,63,.5,.12)*2);assert.ok(measureAttack(wave,rate,n(62,.2,.8)).rise>2);assert.ok(measureAttack(wave,rate,n(62,.5,.8)).rise<1.2);});

test('silent-gap ghost note is removed without suppressing a quiet genuine tone',()=>{const notes=[n(62,.1,.3),n(65,.6,.8),n(69,1,1.2,.12)],wave=audio([[62,.1,.3,.1],[69,1,1.2,.0004]]);const r=verifyPitchEvents(notes,wave,rate,'clean');assert.deepEqual(r.notes.map(n=>n.midi),[62,69]);assert.equal(r.diagnostics.silent,1);assert.equal(verifyPitchEvents(notes,wave,rate,'detailed').notes.length,3);});

test('recover omitted independently struck notes from quieter model candidates',()=>{const notes=[n(62,.1,.3)],candidates=[n(62,.1,.3),n(65,.5,.8,.22),n(69,1,1.3,.2),n(70,1.5,1.7,.2)];const wave=audio([[62,.1,.3,.1],[65,.5,.8,.04],[69,1,1.3,.025]]);const r=recoverPitchEvents(verifyPitchEvents(notes,wave,rate,'clean'),candidates,wave,rate,'clean');assert.deepEqual(r.notes.map(n=>n.midi),[62,65,69]);assert.equal(r.diagnostics.recovered,2);});
test('recovery never duplicates an existing attack or invents a weak simultaneous harmonic',()=>{const notes=[n(48,.1,.6,.8),n(62,.7,1,.7)],candidates=[n(60,.1,.4,.3),n(62,.72,1,.5),n(65,1.2,1.5,.4)];const r=recoverPitchEvents({notes,diagnostics:{}},candidates,[],rate,'clean',()=>({rise:3,after:.01,prominence:1.6}));assert.deepEqual(r.notes.map(n=>n.midi),[48,62,65]);assert.equal(r.diagnostics.recovered,1);});

test('strong independent model reattack survives sustaining pitch energy, weak continuation merges',()=>{
 const first={...n(62,.1,.5),onsetConfidence:.92},repeat={...n(62,.5,.85),onsetConfidence:.91,retrigger:true},fragment={...n(62,.85,1.1),onsetConfidence:.22,retrigger:false};
 const wave=audio([[62,.1,.5,.10],[62,.5,1.1,.12]]);
 const evidence=(samples,rate,n)=>({after:.03,rise:n.start===.1?4:1.20,prominence:1.4});
 const r=verifyPitchEvents([first,repeat,fragment],wave,rate,'clean',evidence);
 assert.deepEqual(r.notes.map(n=>[n.start,n.end]),[[.1,.5],[.5,1.1]]);assert.equal(r.diagnostics.merged,1);
});
test('model retrigger alone cannot turn a steady sustained pitch into repeated strikes',()=>{
 const notes=[n(62,.1,.5),{...n(62,.5,.9),onsetConfidence:.99,retrigger:true}];
 const r=verifyPitchEvents(notes,audio([[62,.1,.9,.1]]),rate,'balanced',()=>({after:.02,rise:1.01,prominence:2}));assert.equal(r.notes.length,1);assert.equal(r.notes[0].end,.9);
});
test('polyphonic overlapping attacks retain separate pitches and same-key timing',()=>{
 const expected=[n(48,.1,.8),n(60,.1,.4),n(64,.1,.7),n(60,.46,.85),n(67,.55,.95)];
 const wave=audio(expected.map((x,i)=>[x.midi,x.start,x.end,.10+i*.013]),1.2);
 const candidates=[...expected,n(60,.40,.46,.2)];
 const r=verifyPitchEvents(candidates,wave,rate,'balanced');
 for(const n of expected)assert.ok(r.notes.some(x=>x.midi===n.midi&&Math.abs(x.start-n.start)<.04),'missing '+n.midi+' at '+n.start);
});

test('broadband transient is rejected but concentrated quiet pitch is retained',()=>{
 const notes=[{...n(65,.2,.32,.25),onsetConfidence:.18},{...n(69,.6,.95,.15),onsetConfidence:.18}];
 const wave=audio([[69,.6,.95,.008]],1.2);let seed=19;for(let i=Math.round(.2*rate);i<Math.round(.32*rate);i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;wave[i]+=(seed/4294967296-.5)*.24;}
 const result=verifyPitchEvents(notes,wave,rate,'balanced',(s,r,x)=>x.midi===65?{after:.005,rise:2,prominence:1.02,tonality:.025,persistence:.2}:measureAttack(s,r,x));
 assert.deepEqual(result.notes.map(x=>x.midi),[69]);assert.equal(result.diagnostics.noise,1);
});
test('simultaneous weak overtone is not mistaken for a separate key, strong octave remains',()=>{
 const wave=audio([[48,.1,.8,.15],[60,.1,.8,.025]],1.2),notes=[{...n(48,.1,.8,.8),onsetConfidence:.9},{...n(60,.1,.8,.25),onsetConfidence:.2}];
 const e=(s,r,x)=>({after:.02,rise:3,prominence:2,fundamental:x.midi===48?.15:.025,tonality:.3,persistence:1});
 const rejected=verifyPitchEvents(notes,wave,rate,'balanced',e);assert.equal(rejected.notes.length,1);assert.equal(rejected.diagnostics.overtones,1);
 assert.equal(verifyPitchEvents([notes[0],{...notes[1],onsetConfidence:.93}],wave,rate,'balanced',e).notes.length,2);
});

test('balanced recovers a quiet short model-supported note without accepting diffuse noise',()=>{
 const quiet={...n(69,.5,.545,.06),onsetConfidence:.8},noise={...n(70,.8,.845,.06),onsetConfidence:.3};
 const wave=audio([[69,.5,.545,.001],[70,.8,.845,.001]],1.2);
 const evidence=(s,r,x)=>x.midi===69?{after:.0001,rise:1.3,prominence:1.15,tonality:.2,persistence:.5}:{after:.0001,rise:1.3,prominence:1.05,tonality:.03,persistence:.1};
 const verified={notes:[],diagnostics:{}};
 assert.deepEqual(recoverPitchEvents(verified,[quiet,noise],wave,rate,'balanced',evidence).notes.map(x=>x.midi),[69]);
 assert.equal(recoverPitchEvents(verified,[quiet,noise],wave,rate,'clean',evidence).notes.length,0);
});
test('strong overlapping reattack splits a long held note, weak duplicate cannot',()=>{
 const original=n(60,.1,.9),repeat={...n(60,.5,.75,.3),retrigger:true,onsetConfidence:.89},weak={...n(60,.7,.82,.2),retrigger:true,onsetConfidence:.3};
 const wave=audio([[60,.1,.9,.1]],1.2),evidence=()=>({after:.01,rise:1.4,prominence:1.5,tonality:.3,persistence:.7});
 const result=recoverPitchEvents({notes:[original],diagnostics:{}},[repeat,weak],wave,rate,'balanced',evidence);
 assert.deepEqual(result.notes.map(x=>[x.start,x.end]),[[.1,.5],[.5,.75]]);assert.equal(original.end,.9);
});

test('short adjacent-pitch leakage is rejected but real semitone chords survive',()=>{
 const sustained={...n(60,.1,.9,.8),onsetConfidence:.9},fragment={...n(61,.35,.43,.4),onsetConfidence:.3},quiet={...n(64,.52,.60,.12),onsetConfidence:.8};
 const wave=audio([[60,.1,.9,.20],[64,.52,.60,.02]],1.2);
 const r=suppressPitchFragments({notes:[sustained,fragment,quiet],diagnostics:{}},wave,rate,'balanced');assert.deepEqual(r.notes.map(x=>x.midi),[60,64]);assert.equal(r.diagnostics.fragments,1);
 const chord=audio([[60,.1,.9,.16],[61,.35,.43,.18]],1.2);
 assert.equal(suppressPitchFragments({notes:[sustained,fragment],diagnostics:{}},chord,rate,'balanced').notes.length,2);
});
test('short same-key continuation merges only if energy does not show a fresh attack',()=>{
 const notes=[{...n(58,.1,.20),onsetConfidence:.9},{...n(58,.20,.65),onsetConfidence:.3}];
 const wave=audio([[58,.1,.65,.2]],1);
 const result=suppressPitchFragments({notes,diagnostics:{}},wave,rate,'balanced',()=>({before:.02,after:.02,rise:1,prominence:2}));assert.equal(result.notes.length,1);assert.equal(result.diagnostics.restrikes,1);
 const repeat=suppressPitchFragments({notes,diagnostics:{}},wave,rate,'balanced',()=>({before:.001,after:.02,rise:20,prominence:2}));assert.equal(repeat.notes.length,2);
});

test('vibrato with confident model peaks is one sustained note, not repeated piano strikes',()=>{
 const notes=[.1,.25,.40,.55,.70].map((start,i)=>({...n(60,start,i===4?.9:start+.15,.85),onsetConfidence:.99,retrigger:i>0}));
 const wave=Float32Array.from({length:rate},(_,i)=>{const t=i/rate;if(t<.1||t>.9)return 0;return .1*(1+.42*Math.sin(2*Math.PI*6*t))*Math.sin(2*Math.PI*hz(60)*t+1.2*Math.sin(2*Math.PI*5*t));});
 const result=mergeSustainedReattacks({notes,diagnostics:{}},wave,rate,'balanced');
 assert.equal(result.notes.length,1);assert.equal(result.notes[0].start,.1);assert.equal(result.notes[0].end,.9);assert.equal(result.diagnostics.sustained,4);
 assert.equal(notes.length,5);
});
test('true repeated key after a release or a strong new strike stays independent',()=>{
 const notes=[{...n(60,.1,.5),onsetConfidence:.95},{...n(60,.5,.9),onsetConfidence:.95,retrigger:true}];
 const gap=audio([[60,.1,.48,.1],[60,.51,.9,.1]],1);
 const strike=Float32Array.from({length:rate},(_,i)=>{const t=i/rate;if(t<.1||t>.9)return 0;return (t<.5?.04:.14)*Math.sin(2*Math.PI*hz(60)*t)+(t>=.5?.09*Math.exp(-(t-.5)*10)*Math.sin(4*Math.PI*hz(60)*t):0);});
 for(const wave of [gap,strike])assert.equal(mergeSustainedReattacks({notes,diagnostics:{}},wave,rate,'balanced').notes.length,2);
});
test('sustain cleanup does not remove a real ascending melody or merge through a rest',()=>{
 const notes=[n(60,.1,.25),n(62,.25,.4),n(64,.4,.55),n(65,.55,.7),n(65,.8,1)];
 const wave=audio(notes.map(x=>[x.midi,x.start,x.end,.1]),1.2);
 assert.deepEqual(mergeSustainedReattacks({notes,diagnostics:{}},wave,rate,'balanced').notes,notes);
});

test('final audit removes unsupported model notes, even confident ones, but retains quiet real notes',()=>{
 const wave=audio([[60,.1,.75,.15],[67,.24,.52,.003],[72,.85,1.15,.10]],1.4);
 const notes=[{...n(60,.1,.75),onsetConfidence:.95},{...n(61,.2,.55,.22),onsetConfidence:.98,recovered:true,frameSupport:.22},{...n(67,.24,.52,.1),onsetConfidence:.7},{...n(72,.85,1.15),onsetConfidence:.9}];
 const r=auditPitchCandidates({notes,diagnostics:{}},wave,rate,'balanced');
 assert.deepEqual(r.notes.map(x=>x.midi),[60,67,72]);assert.equal(r.diagnostics.unsupported,1);
});
test('final audit distinguishes a synchronized weak harmonic from an independently played octave',()=>{
 const wave=Float32Array.from({length:rate*2},(_,i)=>{const t=i/rate;if(t<.1||t>1.1)return 0;const age=t-.1,env=Math.min(1,age/.01)*Math.exp(-age*1.8);return env*(.19*Math.sin(2*Math.PI*hz(48)*age)+.045*Math.sin(2*Math.PI*hz(60)*age));});
 const low={...n(48,.1,1.1,.8),onsetConfidence:.96},upper={...n(60,.1,1.1,.32),onsetConfidence:.48,recovered:true};
 assert.equal(auditPitchCandidates({notes:[low,upper],diagnostics:{}},wave,rate,'balanced').notes.length,1);
 const independent={...upper,onsetConfidence:.95,velocity:.75};
 assert.equal(auditPitchCandidates({notes:[low,independent],diagnostics:{}},wave,rate,'balanced').notes.length,2);
 const later={...upper,start:.45,end:.9,onsetConfidence:.92};
 const withOctave=wave.map((v,i)=>{const t=i/rate-.45;return v+(t>=0&&t<.45?.1*Math.min(1,t/.01)*Math.sin(2*Math.PI*hz(60)*t):0);});
 assert.equal(auditPitchCandidates({notes:[low,later],diagnostics:{}},withOctave,rate,'balanced').notes.length,2);
});
test('final audio audit retains genuine chromatic movement and low notes rather than snapping to a key',()=>{
 const expected=[n(36,.1,.5,.6,'left'),n(60,.15,.28,.2),n(61,.30,.43,.3),n(62,.45,.59,.35),n(63,.61,.8,.3)];
 const wave=audio(expected.map(x=>[x.midi,x.start,x.end,x.velocity*.15]),1);
 const r=auditPitchCandidates({notes:expected,diagnostics:{}},wave,rate,'balanced');assert.deepEqual(r.notes.map(x=>x.midi),expected.map(x=>x.midi));
});


test('delayed copies after an intervening pitch are suppressed, not counted as new keys',()=>{
 const first={...n(60,.12,.29,.86),onsetConfidence:.96,frameSupport:.95},other={...n(64,.34,.46,.7),onsetConfidence:.95,frameSupport:.9},echo={...n(60,.52,.69,.34),onsetConfidence:.95,frameSupport:.8,retrigger:true},again={...n(60,.92,1.09,.16),onsetConfidence:.84,frameSupport:.6};
 const wave=new Float32Array(rate*1.5),sample=Float32Array.from({length:Math.round(rate*.17)},(_,i)=>{const t=i/rate,f=hz(60);return .2*Math.min(1,t/.006)*Math.exp(-t*16)*(Math.sin(2*Math.PI*f*t)+.45*Math.exp(-t*15)*Math.sin(4*Math.PI*f*t)+.19*Math.exp(-t*32)*Math.sin(6*Math.PI*f*t));});
 for(const [start,gain]of [[.12,1],[.52,.34],[.92,.13]]){let offset=Math.round(start*rate);for(let i=0;i<sample.length;i++)wave[offset+i]+=sample[i]*gain;}
 const additional=audio([[64,.34,.46,.1]],1.5);for(let i=0;i<wave.length;i++)wave[i]+=additional[i];
 assert.ok(echoCopyEvidence(wave,rate,first,echo));
 const result=suppressEchoNotes({notes:[first,other,echo,again],diagnostics:{}},wave,rate,'balanced');
 assert.deepEqual(result.notes.map(x=>[x.midi,x.start]),[[60,.12],[64,.34]]);assert.equal(result.diagnostics.echoCopies,2);
});
test('fresh quieter strike with different attack and a loud repeated key are preserved',()=>{
 const first={...n(60,.1,.27,.8),onsetConfidence:.96,frameSupport:.9},second={...n(60,.55,.72,.35),onsetConfidence:.93,frameSupport:.9},third={...n(60,.95,1.12,.8),onsetConfidence:.95,frameSupport:.9};
 const wave=Float32Array.from({length:rate*1.5},(_,i)=>{const t=i/rate;let value=0;for(const [s,amp,shape]of [[.1,.2,0],[.55,.065,1],[.95,.19,0]]){const age=t-s;if(age<0||age>.17)continue;value+=amp*Math.min(1,age/(shape?.028:.006))*Math.exp(-age*(shape?5:16))*(Math.sin(2*Math.PI*hz(60)*age)+ (shape?-.62:.45)*Math.sin(4*Math.PI*hz(60)*age)*Math.exp(-age*15));}return value;});
 const r=suppressEchoNotes({notes:[first,second,third],diagnostics:{}},wave,rate,'balanced');assert.equal(r.notes.length,3);
});
test('quiet diffuse tail is suppressed only without independent attack evidence',()=>{
 const first={...n(60,.1,.3,.8),onsetConfidence:.95,frameSupport:.9},tail={...n(60,.42,.56,.24),onsetConfidence:.39,frameSupport:.3};
 const wave=audio([[60,.1,.7,.1]],1);
 const evidence=(s,r,x)=>x===first?{after:.1,before:0,rise:100}:{after:.018,before:.016,rise:1.125};
 const result=suppressEchoNotes({notes:[first,tail],diagnostics:{}},wave,rate,'balanced',evidence);assert.equal(result.notes.length,1);assert.equal(result.diagnostics.echoTails,1);
 const real={...tail,onsetConfidence:.95,frameSupport:.9};assert.equal(suppressEchoNotes({notes:[first,real],diagnostics:{}},wave,rate,'balanced',evidence).notes.length,2);
});
