import {inferWithFallback} from './pitchBackend.js';
import {extractYouTubeAudio} from './legacy/utils/extractorConfig.ts';import {ANALYSIS_VERSION} from './transcription.js';import {canonicalMusicLink,isQQMusic,youtubeVideoId,sunoClipId,referenceFor,spotifyTrackId} from './musicLinks.js';
const MAX=100*1024*1024;const cancelled=s=>{if(s.aborted)throw new DOMException('Cancelled','AbortError')};
async function blob(r){if(!r.ok)throw Error('Audio request failed (HTTP '+r.status+').');const type=r.headers.get('content-type')||'';if(!/^(audio\/|video\/|application\/octet-stream)/i.test(type))throw Error('The link did not return an audio file.');if(Number(r.headers.get('content-length'))>MAX)throw Error('Maximum file size is 100 MB.');const b=await r.blob();if(b.size>MAX||!b.size)throw Error('Audio file is empty or too large.');return b;}
export async function retrieve(url,signal,progress){const u=new URL(canonicalMusicLink(url));if(u.protocol!=='https:'||u.username||u.password)throw Error('Enter a public HTTPS music URL.');
const spotifyId=spotifyTrackId(u.href);
if(spotifyId){const error=Error('Spotify is available as a listening reference. Attach an independently obtained audio recording that you have permission to analyze.');error.reference=referenceFor(u.href);throw error;}
const videoId=youtubeVideoId(u.href);
if(videoId){
 progress('Retrieving YouTube audio',2);
 const authorized=import.meta.env.VITE_YOUTUBE_AUTHORIZED_AUDIO_API;
 // A separately configured service may supply an audio copy the operator
 // has rights to provide. Never use iframe scraping, cookies or IP rotation.
 try{
 if(authorized){
  const r=await fetch(authorized,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:u.href,videoId}),signal,credentials:'omit'});
  if(r.ok){return {blob:await blob(r),title:decodeURIComponent(r.headers.get('X-Video-Title')||'YouTube recording'),artist:decodeURIComponent(r.headers.get('X-Video-Artist')||''),provider:'YouTube',source:u.href};}
  if(r.status!==404)throw Error('Authorized audio source unavailable (HTTP '+r.status+'). Attach a permitted recording instead.');
 }
 const r=await extractYouTubeAudio(u.href,{baseUrl:import.meta.env.VITE_EXTRACTOR_API||'/api/youtube',signal,skipWarmup:true,onProgress:e=>progress(e.message,Math.min(4,e.pct||2))});
 if(r.blob.size>MAX||!r.blob.size)throw Error('Audio is empty or exceeds 100 MB.');
 if(r.blob.type&&!/^(audio\/|video\/|application\/octet-stream)/i.test(r.blob.type))throw Error('The audio server returned an unsupported response.');
 return {blob:r.blob,title:r.title,artist:r.artist,source:u.href,provider:'YouTube'};
 }catch(e){if(signal.aborted)throw e;if(['YOUTUBE_BOT_CHALLENGE','YOUTUBE_RATE_LIMITED','YOUTUBE_HTTP_403'].includes(e.code)){const blocked=Error('YouTube did not authorize automated audio retrieval. Attach an authorized audio file for this video, or open the original on YouTube.');blocked.code=e.code;blocked.videoId=videoId;blocked.source=u.href;blocked.reference=referenceFor(u.href);throw blocked;}e.videoId=videoId;e.source=u.href;e.reference=referenceFor(u.href);throw e;}
}
if(isQQMusic(u.href)){progress('Resolving QQ Music song',2);const response=await fetch('/api/qq-music',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:u.href}),signal,credentials:'same-origin'});if(!response.ok){let message=response.status===404?'QQ Music API route is missing (HTTP 404). Check whether the Netlify or Vercel backend function was deployed.':'QQ Music import failed (HTTP '+response.status+').';try{message=(await response.json()).error||message;}catch{}throw Error(message);}const mid=response.headers.get('X-QQ-Mid'),title=decodeURIComponent(response.headers.get('X-QQ-Title')||'QQ Music'),artist=decodeURIComponent(response.headers.get('X-QQ-Artist')||'');progress('Downloading available QQ Music audio',4);return {blob:await blob(response),title,artist,provider:'QQ Music',expectedDuration:Number(response.headers.get('X-QQ-Duration'))||0,source:mid?'https://y.qq.com/n/ryqq/songDetail/'+mid:u.href};}
if(/\.(mp3|wav|m4a|aac|ogg|flac|webm|mp4)$/i.test(u.pathname)){return {blob:await blob(await fetch(u.href,{signal,credentials:'omit'})),title:decodeURIComponent(u.pathname.split('/').pop()),source:u.href};}
const sunoId=sunoClipId(u.href);if(sunoId){const {importSuno}=await import('./sunoAudio.js');return {blob:await importSuno(sunoId,signal,progress),title:'Suno '+sunoId.slice(0,8),provider:'Suno',source:u.href};}
if(['suno.com','www.suno.com','suno.ai','www.suno.ai'].includes(u.hostname))throw Error('Paste an individual Suno song URL, not a playlist or profile.');
const endpoint=import.meta.env.VITE_MEDIA_RESOLVER_API;if(!endpoint)throw Error('This provider requires an authorized audio resolver. Upload a recording or use an accessible direct audio URL.');const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:u.href}),signal,credentials:'omit'});return {blob:await blob(r),title:u.hostname,source:u.href};}
async function decode(b){if(!b.size||b.size>MAX)throw Error('Select audio under 100 MB.');const ctx=new AudioContext();try{const a=await ctx.decodeAudioData(await b.arrayBuffer());if(a.duration<.25||a.duration>600)throw Error('Supported duration is 0.25 seconds to 10 minutes.');return a;}finally{await ctx.close();}}
function harmony(a,signal,progress){return new Promise((resolve,reject)=>{const w=new Worker(new URL('./legacy/audio/analyzerWorker.ts',import.meta.url),{type:'module'});let ended=false;const finish=(err,val)=>{if(ended)return;ended=true;clearTimeout(timer);signal.removeEventListener('abort',abort);w.terminate();err?reject(err):resolve(val);};const abort=()=>finish(new DOMException('Cancelled','AbortError'));const timer=setTimeout(()=>finish(Error('Harmony analysis timed out')),240000);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)return abort();w.onerror=e=>finish(Error(e.message||'Harmony worker failed'));w.onmessage=({data})=>{if(data.type==='progress')progress(data.message,Math.round(data.percent*.45));if(data.type==='result')finish(null,data.analysis);if(data.type==='error')finish(Error(data.error));};const l=a.getChannelData(0),r=a.numberOfChannels>1?a.getChannelData(1):null,mono=new Float32Array(l.length),side=r?new Float32Array(l.length):null;for(let i=0;i<l.length;i++){mono[i]=r?(l[i]+r[i])/2:l[i];if(side)side[i]=(l[i]-r[i])/2;}w.postMessage({channelData:mono,sideChannelData:side,sampleRate:a.sampleRate,duration:a.duration},side?[mono.buffer,side.buffer]:[mono.buffer]);});}
// One bounded in-memory cache: changing the profile for the same saved
// Blob does not repeat neural inference or chord extraction.
let lastInference=null,modelPromise=null,modelIdle=null,modelBusy=0,tfPromise=null,forceCPU=false;
function tensorflow(){return tfPromise||(tfPromise=import('@tensorflow/tfjs'));}
async function releaseModel(force=false){if(modelBusy&&!force)return;clearTimeout(modelIdle);const old=modelPromise;modelPromise=null;if(old)try{const m=await old;(await m.model)?.dispose();}catch{}}
async function pitchModel(){
 clearTimeout(modelIdle);
 if(!modelPromise)modelPromise=(async()=>{const tf=await tensorflow();if(forceCPU&&tf.getBackend()!=='cpu'){if(!await tf.setBackend('cpu'))throw Error('CPU pitch inference is unavailable.');}await tf.ready();const {BasicPitch}=await import('@spotify/basic-pitch');const m=new BasicPitch(new URL('/model/model.json',location.origin).href);await m.model;return m;})();
 try{return await modelPromise;}catch(e){await releaseModel(true);throw e;}
}
function scheduleModelRelease(){clearTimeout(modelIdle);if(!modelBusy)modelIdle=setTimeout(()=>void releaseModel(),60000);}
export function warmPitchModel(){if(modelBusy)return;void pitchModel().then(scheduleModelRelease).catch(()=>{});}
function decodeInWorker(data,signal){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./noteDecode.worker.js',import.meta.url),{type:'module'});let settled=false;
  const done=(err,value)=>{if(settled)return;settled=true;worker.terminate();signal.removeEventListener('abort',abort);err?reject(err):resolve(value);};
  const abort=()=>done(new DOMException('Cancelled','AbortError'));signal.addEventListener('abort',abort,{once:true});if(signal.aborted)return abort();
  worker.onerror=e=>done(Error(e.message||'Note decoding worker failed'));worker.onmessage=({data})=>data.error?done(Error(data.error)):done(null,data);
  const frames=data.frames.slice(),onsets=data.onsets.slice(),samples=data.samples.slice();
  worker.postMessage({...data,frames,onsets,samples},[frames.buffer,onsets.buffer,samples.buffer]);
 });
}
function pack(rows){const cols=rows[0]?.length||88,out=new Float32Array(rows.length*cols);rows.forEach((r,i)=>out.set(r,i*cols));return out;}
export async function analyze(input,signal,progress,profile='balanced'){
 const started=performance.now(),timings={},cached=lastInference?.blob===input.blob?lastInference:null;
 let duration,h=null,warning='',samples,frames,onsets,verifiedTask=null;
 if(cached){
  ({duration,h,warning,samples,frames,onsets}=cached);timings.cached=true;progress('Reusing saved pitch and harmony analysis',80);
 }else{
  let mark=performance.now();progress('Decoding audio',5);const audio=await decode(input.blob);cancelled(signal);duration=audio.duration;timings.decodeMs=Math.round(performance.now()-mark);
  // Harmony and neural inference are independent. Run the inherited
  // chord worker concurrently with the model rather than waiting for it.
  let hp=0,np=0,lastProgress=5;
  const update=(message)=>{const value=Math.min(84,Math.round(5+hp*24+np*55));if(value>lastProgress){lastProgress=value;progress(message,value);}};
  const harmonyStart=performance.now();
  const harmonicTask=harmony(audio,signal,(message,p)=>{hp=Math.min(1,p/45);update(message);}).then(result=>{timings.harmonyMs=Math.round(performance.now()-harmonyStart);hp=1;update('Harmony ready');return {h:result,warning:''};},e=>({h:null,warning:signal.aborted?'':'Harmony unavailable: '+e.message}));
  mark=performance.now();const offline=new OfflineAudioContext(1,Math.ceil(duration*22050),22050),source=offline.createBufferSource();source.buffer=audio;source.connect(offline.destination);source.start();const mono=await offline.startRendering();cancelled(signal);samples=mono.getChannelData(0).slice();timings.resampleMs=Math.round(performance.now()-mark);
  mark=performance.now();modelBusy++;
  try{
   const tf=await tensorflow();
   const result=await inferWithFallback({getBackend:()=>tf.getBackend(),signal,
    onFallback:()=>{timings.cpuFallback=true;progress('Graphics acceleration failed. Retrying on CPU',Math.max(5,lastProgress));},
    switchToCpu:async()=>{await releaseModel(true);forceCPU=true;if(!await tf.setBackend('cpu'))throw Error('CPU pitch inference is unavailable.');await tf.ready();},
    // Allocate fresh output arrays on every attempt. Never append partial
    // WebGL results to the successful CPU inference.
    evaluate:async()=>{const fs=[],os=[],model=await pitchModel();cancelled(signal);
     await model.evaluateModel(samples,(f,o)=>{cancelled(signal);for(const row of f)fs.push(row);for(const row of o)os.push(row);},p=>{np=Math.max(0,Math.min(1,p));update('Transcribing individual notes');});
     cancelled(signal);if(!fs.length||!os.length)throw Error('Pitch model returned no frames.');return {frames:pack(fs),onsets:pack(os)};}
   });
   ({frames,onsets}=result);timings.backend=tf.getBackend();
  }catch(e){await releaseModel(true);throw e;}finally{modelBusy--;scheduleModelRelease();}
  timings.modelMs=Math.round(performance.now()-mark);
  // Begin note verification while the independent chord worker finishes.
  const verifyStart=performance.now();verifiedTask=decodeInWorker({frames,onsets,cols:88,samples,rate:22050,duration,profile},signal).then(result=>{timings.noteDecodeMs=Math.round(performance.now()-verifyStart);return {result};},error=>({error}));
  ({h,warning}=await harmonicTask);cancelled(signal);
  const cacheBytes=samples.byteLength+frames.byteLength+onsets.byteLength;
  lastInference=cacheBytes<=48*1024*1024?{blob:input.blob,duration,h,warning,samples,frames,onsets}:null;
 }
 if(input.provider==='QQ Music'&&input.expectedDuration&&duration<input.expectedDuration-5){warning=[warning,'QQ Music returned only part of this song. Analysis covers the available audio, not the complete track.'].filter(Boolean).join(' ');input={...input,partial:true};}
 cancelled(signal);progress('Checking pitched notes and filtering noise',86);const postStart=performance.now();
 const outcome=verifiedTask?await verifiedTask:{result:await decodeInWorker({frames,onsets,cols:88,samples,rate:22050,duration,profile},signal)};if(outcome.error)throw outcome.error;const verified=outcome.result;
 timings.noteDecodeMs??=Math.round(performance.now()-postStart);timings.totalMs=Math.round(performance.now()-started);cancelled(signal);progress('Pitch verification complete',97);
 return {...input,id:crypto.randomUUID(),created:Date.now(),duration,notes:verified.notes,harmony:h?{estimatedBpm:h.estimatedBpm,key:h.key,timeSignature:h.timeSignature,chordSegments:h.chordSegments,sections:h.sections,beats:h.beats}:null,warning,diagnostics:{...verified.diagnostics,timings},version:ANALYSIS_VERSION,profile,favorite:false};
}
