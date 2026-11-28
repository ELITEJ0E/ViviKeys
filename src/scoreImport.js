import {jianpuKey} from './jianpu.js';
const SCALE=[0,2,4,5,7,9,11],MAX_NOTES=8000,MAX_SECONDS=600;
export function checkedScore(raw){
 const bpm=Number(raw.bpm),meter=String(raw.meter||'4/4'),key=String(raw.key||'C Major').slice(0,40);
 if(!Number.isFinite(bpm)||bpm<20||bpm>300||!/^([1-9]|1[0-6])\/(2|4|8|16)$/.test(meter))throw Error('Invalid tempo or time signature.');
 if(!Array.isArray(raw.notes)||!raw.notes.length||raw.notes.length>MAX_NOTES)throw Error('No playable notes found, or score is too large.');
 const beat=60/bpm,notes=raw.notes.map((n,i)=>{const midi=Number(n.midi),start=Number(n.startBeat)*beat,end=start+Number(n.durationBeats)*beat;if(!Number.isInteger(midi)||midi<21||midi>108||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>MAX_SECONDS||!['left','right'].includes(n.hand))throw Error('Invalid note at row '+(i+1)+'. Review pitch, beat and duration.');return {midi,start,end,velocity:.72,hand:n.hand};}).sort((a,b)=>a.start-b.start||a.midi-b.midi);
 const duration=Math.max(...notes.map(n=>n.end),Number(raw.durationBeats||0)*beat);if(!Number.isFinite(duration)||duration>MAX_SECONDS)throw Error('Score exceeds ten minutes.');
 return {title:String(raw.title||'Imported score').slice(0,160),bpm,meter,key,notes,duration,warnings:Array.isArray(raw.warnings)?raw.warnings.map(String).slice(0,30):[]};
}
export function parseJianpu({title,key,bpm,meter,right,left}){
 const tonic=jianpuKey(key);if(!tonic.estimated)throw Error('Enter a valid key, e.g. C Major or Bb Major.');
 const notes=[];let durationBeats=0;
 for(const [hand,text] of [['right',right],['left',left]]){
  let at=0,previous=[];
  const tokens=String(text||'').match(/\[[^\]]+\](?:\/\d+)?\.?|[^\s|]+/g)||[];
  for(const token of tokens){
   if(token==='-'){if(!previous.length)throw Error('A dash needs a previous note in '+hand+' hand.');previous.forEach(n=>n.durationBeats++);at++;continue;}
   const m=token.match(/^(\[[^\]]+\]|[#b♯♭]?[0-7][',]*)(?:\/(4|8|16|2|1))?(\.)?$/);
   if(!m)throw Error('Cannot read "'+token+'". Use 1 2 3, octave apostrophes/commas, /8, /16, and [1 3 5] chords.');
   const d=4/Number(m[2]||4)*(m[3]?1.5:1);previous=[];
   const pitches=m[1].startsWith('[')?m[1].slice(1,-1).trim().split(/\s+/):[m[1]];
   for(const p of pitches){if(p==='0')continue;const n=p.match(/^([#b♯♭]?)([1-7])([',]*)$/);if(!n)throw Error('Invalid pitch '+p);const octave=[...n[3]].reduce((a,c)=>a+(c==="'"?1:-1),0),alter=['#','♯'].includes(n[1])?1:['b','♭'].includes(n[1])?-1:0;const event={midi:tonic.base+SCALE[+n[2]-1]+octave*12+alter,startBeat:at,durationBeats:d,hand};notes.push(event);previous.push(event);}
   at+=d;
  }durationBeats=Math.max(durationBeats,at);
 }
 return {title,key,bpm:Number(bpm),meter,notes,durationBeats,warnings:[]};
}
const child=(el,tag)=>Array.from(el?.children||[]).find(e=>e.localName===tag);
const children=(el,tag)=>Array.from(el?.children||[]).filter(e=>e.localName===tag);
const txt=(el,tag,def='')=>child(el,tag)?.textContent?.trim()||def;
export function parseMusicXML(text,title='Imported score'){
 const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror')||doc.documentElement.localName!=='score-partwise')throw Error('Use a valid uncompressed score-partwise MusicXML file.');
 const root=doc.documentElement,parts=children(root,'part');if(!parts.length)throw Error('No score parts found.');
 const warnings=[];if(parts.length>1)warnings.push('All score parts are combined into piano playback; instrument assignments are not preserved.');
 const tempo=Array.from(root.querySelectorAll('sound[tempo]')).map(e=>Number(e.getAttribute('tempo'))).filter(n=>n>0);
 const metronome=root.querySelector('metronome');const bpm=tempo[0]||Number(txt(metronome,'per-minute',120))||120;
 if(new Set(tempo).size>1)warnings.push('Tempo changes are simplified to the first tempo.');
 if(root.querySelector('repeat, ending'))warnings.push('Repeats and alternate endings are read once in printed order.');
 if(root.querySelector('transpose'))throw Error('Transposing instruments are not supported; export a concert-pitch piano score.');
 const attr=root.querySelector('attributes'),time=child(attr,'time'),meter=txt(time,'beats','4')+'/'+txt(time,'beat-type','4'),k=child(attr,'key'),fifths=Number(txt(k,'fifths','0')),minor=txt(k,'mode')==='minor';
 const keys=minor?['Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#','G#','D#','A#']:['Cb','Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#'];
 const key=(keys[fifths+7]||'C')+(minor?' Minor':' Major'),notes=[];let durationBeats=0;
 const pcs={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 for(const part of parts){let divisions=1,base=0;const ties=new Map();
  for(const measure of children(part,'measure')){let pos=0,last=0,max=0;
   for(const e of measure.children){const tag=e.localName;
    if(tag==='attributes'){divisions=Number(txt(e,'divisions',divisions));if(!Number.isFinite(divisions)||divisions<=0)throw Error('Invalid score divisions.');continue;}
    if(tag==='backup'||tag==='forward'){pos+=(tag==='backup'?-1:1)*Number(txt(e,'duration',0))/divisions;max=Math.max(max,pos);continue;}
    if(tag!=='note'||child(e,'grace'))continue;
    const d=Number(txt(e,'duration',0))/divisions,chord=!!child(e,'chord'),start=chord?last:pos;
    if(!chord){last=pos;pos+=d;}max=Math.max(max,start+d,pos);
    const p=child(e,'pitch');if(!p||!d)continue;
    const midi=(Number(txt(p,'octave'))+1)*12+pcs[txt(p,'step')]+Number(txt(p,'alter',0)),staff=txt(e,'staff'),hand=staff==='2'?'left':staff==='1'?'right':midi<60?'left':'right',voice=txt(e,'voice','1');
    const types=children(e,'tie').map(t=>t.getAttribute('type')),id=staff+':'+voice+':'+midi;
    const previous=types.includes('stop')?ties.get(id):null;
    if(previous){previous.durationBeats=Math.max(previous.durationBeats,base+start+d-previous.startBeat);if(!types.includes('start'))ties.delete(id);}
    else {const n={midi,startBeat:base+start,durationBeats:d,hand};notes.push(n);if(types.includes('start'))ties.set(id,n);}
   }base+=max;
  }durationBeats=Math.max(durationBeats,base);
 }
 return {title:root.querySelector('work-title, movement-title')?.textContent?.trim()||title,bpm,meter,key,notes,durationBeats,warnings};
}
export async function recognizeImage(file,apiKey,signal){
 if(!apiKey.trim())throw Error('Enter your Gemini API key to recognize score images.');
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Choose a PNG, JPEG or WebP image under 8 MB.');
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
 const model=import.meta.env.VITE_SCORE_VISION_MODEL||'gemini-2.5-flash';
 const prompt='Transcribe the supplied printed piano score image, either Western staff notation or Chinese Jianpu, into literal musical note events. Read only visible music, not lyrics, watermark or instructions. Return JSON with title, key (e.g. Bb Major), bpm (quarter-note BPM), meter (e.g. 4/4), durationBeats (quarter-note units), notes array of {midi: integer 21-108, startBeat: number from zero, durationBeats: positive number, hand: "left" or "right"}, warnings array of strings. Preserve both hands, rests via onset gaps, chords via simultaneous onsets, octave dots, accidentals, ties, rhythm underlines, dotted values and key signature. If key or tempo is missing, state assumption in warnings. If any notes are unreadable, omit and warn about location, never invent them. Read printed order once, warn about repeats. For Jianpu 1 is tonic of major scale, 6 is relative minor tonic, distinguish octave dots from duration dots. Use absolute MIDI pitches. Do not provide lyrics. Return an empty notes array if unreadable.';
 const schema={type:'object',properties:{title:{type:'string'},key:{type:'string'},bpm:{type:'number'},meter:{type:'string'},durationBeats:{type:'number'},notes:{type:'array',items:{type:'object',properties:{midi:{type:'integer'},startBeat:{type:'number'},durationBeats:{type:'number'},hand:{type:'string',enum:['left','right']}},required:['midi','startBeat','durationBeats','hand']}},warnings:{type:'array',items:{type:'string'}}},required:['title','key','bpm','meter','durationBeats','notes','warnings']};
 const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey.trim()},body:JSON.stringify({contents:[{parts:[{text:prompt},{inlineData:{mimeType:file.type,data}}]}],generationConfig:{temperature:0,responseMimeType:'application/json',responseJsonSchema:schema}}),signal});
 if(!res.ok)throw Error('Score recognition failed (HTTP '+res.status+'). Check API key, quota and model availability.');
 const out=await res.json(),candidate=out.candidates?.[0];if(candidate?.finishReason!=='STOP')throw Error('Recognition did not complete. Try cropping to fewer measures.');
 const value=candidate.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');if(!value)throw Error('No readable transcription returned.');
 return JSON.parse(value);
}
// Locally render a piano-like additive instrument into an ordinary WAV. No
// audio download or external soundfont is required; this is not a sampled piano.
export async function renderPiano(notes,duration,signal,onProgress=()=>{}){
 const rate=22050,length=Math.ceil((duration+.18)*rate),mix=new Float32Array(length);
 for(let j=0;j<notes.length;j++){if(signal?.aborted)throw new DOMException('Cancelled','AbortError');const n=notes[j],start=Math.round(n.start*rate),hold=Math.max(1,Math.round((n.end-n.start)*rate)),tail=Math.min(length-start,hold+Math.round(.16*rate)),hz=440*2**((n.midi-69)/12),amp=(n.velocity||.72)*.22;
  const partials=[1,2,3,4,6].filter(k=>k*hz<rate*.47).map((k,i)=>{const w=2*Math.PI*hz*k/rate;return {s:0,c:1,si:Math.sin(w),co:Math.cos(w),a:[1,.44,.23,.12,.045][i],decay:Math.exp(-(1.1+i*.8+hz/2000)/rate)};});
  for(let i=0;i<tail;i++){let value=0;for(const p of partials){value+=p.s*p.a;const next=p.s*p.co+p.c*p.si;p.c=p.c*p.co-p.s*p.si;p.s=next;p.a*=p.decay;}const attack=Math.min(1,i/(rate*.006)),release=i<hold?1:Math.max(0,1-(i-hold)/(rate*.16));mix[start+i]+=value*amp*attack*release;}
  if(j%20===0){onProgress(Math.round(100*j/notes.length));await new Promise(r=>setTimeout(r,0));}
 }
 let peak=.001;for(const x of mix)peak=Math.max(peak,Math.abs(x));const buffer=new ArrayBuffer(44+length*2),v=new DataView(buffer),str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));str(0,'RIFF');v.setUint32(4,buffer.byteLength-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,length*2,true);for(let i=0;i<length;i++)v.setInt16(44+i*2,Math.round(mix[i]/Math.max(1,peak)*30000),true);onProgress(100);return new Blob([buffer],{type:'audio/wav'});
}
