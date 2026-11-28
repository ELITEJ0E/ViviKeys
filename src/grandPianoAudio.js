import {GRAND_RATE,neededSamples,alignSample} from './grandPiano.js';
const abort=signal=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
export async function renderGrandPiano(notes,duration,hand='both',signal,onProgress=()=>{}){
 abort(signal);const list=neededSamples(notes,hand),samples={},transfer=[],decoder=new OfflineAudioContext(2,1,GRAND_RATE);let next=0,done=0;
 onProgress(0);
 async function load(){while(next<list.length){abort(signal);const item=list[next++],r=await fetch('/grand-piano/v'+item.layer+'/'+item.root+'.mp3',{signal});if(!r.ok)throw Error('Grand piano samples could not load. Please retry.');const audio=await decoder.decodeAudioData(await r.arrayBuffer());abort(signal);
 const length=Math.min(audio.length,Math.ceil(GRAND_RATE*10)),{left,right}=alignSample(audio.getChannelData(0).subarray(0,length),audio.numberOfChannels>1?audio.getChannelData(1).subarray(0,length):null,GRAND_RATE);samples[item.key]={left,right};transfer.push(left.buffer);if(right)transfer.push(right.buffer);onProgress(Math.round(++done/Math.max(1,list.length)*75));}}
 await Promise.all(Array.from({length:Math.min(4,list.length)},load));abort(signal);onProgress(80);
 return new Promise((resolve,reject)=>{const w=new Worker(new URL('./grandPiano.worker.js',import.meta.url),{type:'module'});let settled=false;function finish(error,blob){if(settled)return;settled=true;w.terminate();signal?.removeEventListener('abort',cancel);if(error)reject(error);else{onProgress(100);resolve(blob);}}const cancel=()=>finish(new DOMException('Cancelled','AbortError'));signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)return cancel();w.onerror=e=>finish(Error(e.message||'Grand piano rendering failed'));w.onmessage=({data})=>data.error?finish(Error(data.error)):finish(null,new Blob([data.buffer],{type:'audio/wav'}));w.postMessage({notes,duration,hand,samples,rate:GRAND_RATE},transfer);});
}
