import {GRAND_RATE,neededSamples,alignSample} from './grandPiano.js';
const abort=signal=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
// Retain a small LRU of decoded acoustic samples across hand/profile changes.
// Worker transfers use copies, so cached samples remain usable. Never keep
// more than 24 MiB of decoded audio in this cache.
const sampleCache=new Map(),CACHE_LIMIT=24*1024*1024;let cacheBytes=0;
const sampleSize=s=>s.left.byteLength+(s.right?.byteLength||0);
function getSample(key){const v=sampleCache.get(key);if(v){sampleCache.delete(key);sampleCache.set(key,v);}return v;}
function rememberSample(key,s){const bytes=sampleSize(s);if(bytes>CACHE_LIMIT)return;const old=sampleCache.get(key);if(old){cacheBytes-=sampleSize(old);sampleCache.delete(key);}while(cacheBytes+bytes>CACHE_LIMIT&&sampleCache.size){const k=sampleCache.keys().next().value;cacheBytes-=sampleSize(sampleCache.get(k));sampleCache.delete(k);}sampleCache.set(key,s);cacheBytes+=bytes;}
export async function renderGrandPiano(notes,duration,hand='both',signal,onProgress=()=>{}){
 abort(signal);const list=neededSamples(notes,hand),samples={},transfer=[],decoder=new OfflineAudioContext(2,1,GRAND_RATE);let next=0,done=0;
 onProgress(0);
 async function load(){while(next<list.length){abort(signal);const item=list[next++];let sample=getSample(item.key);if(!sample){const r=await fetch('/grand-piano/v'+item.layer+'/'+item.root+'.mp3',{signal});if(!r.ok)throw Error('Grand piano samples could not load. Please retry.');const audio=await decoder.decodeAudioData(await r.arrayBuffer());abort(signal);
 const length=Math.min(audio.length,Math.ceil(GRAND_RATE*10));sample=alignSample(audio.getChannelData(0).subarray(0,length),audio.numberOfChannels>1?audio.getChannelData(1).subarray(0,length):null,GRAND_RATE);rememberSample(item.key,sample);}
 const left=sample.left.slice(),right=sample.right?.slice()||null;samples[item.key]={left,right};transfer.push(left.buffer);if(right)transfer.push(right.buffer);onProgress(Math.round(++done/Math.max(1,list.length)*75));}}
 await Promise.all(Array.from({length:Math.min(4,list.length)},load));abort(signal);onProgress(80);
 return new Promise((resolve,reject)=>{const w=new Worker(new URL('./grandPiano.worker.js',import.meta.url),{type:'module'});let settled=false;function finish(error,blob){if(settled)return;settled=true;w.terminate();signal?.removeEventListener('abort',cancel);if(error)reject(error);else{onProgress(100);resolve(blob);}}const cancel=()=>finish(new DOMException('Cancelled','AbortError'));signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)return cancel();w.onerror=e=>finish(Error(e.message||'Grand piano rendering failed'));w.onmessage=({data})=>data.error?finish(Error(data.error)):finish(null,new Blob([data.buffer],{type:'audio/wav'}));w.postMessage({notes,duration,hand,samples,rate:GRAND_RATE},transfer);});
}
