import {videoPlan} from './videoExportPlan.js';
import {renderGrandPiano} from './grandPianoAudio.js';
const check=signal=>{if(signal.aborted)throw new DOMException('Cancelled','AbortError');};
export async function exportRollVideo(song,options,signal,progress){
 const plan=videoPlan(song,options);check(signal);
 if(!globalThis.Worker||!globalThis.OffscreenCanvas||!globalThis.VideoEncoder)throw Error('MP4 export requires a browser with WebCodecs and OffscreenCanvas, such as a recent Chrome, Edge or Safari.');
 const {canEncodeVideo}=await import('mediabunny');const bitrate=options.resolution===1080?(options.fps===60?6e6:4e6):(options.fps===60?3e6:2e6);if(!await canEncodeVideo('avc',{width:plan.width,height:plan.height,bitrate}))throw Error('This browser cannot encode H.264 MP4 at the chosen size. Try 720p / 30 FPS in an updated Chrome, Edge or Safari browser.');check(signal);
 let pcm=null,sampleRate=48000;
 if(options.source!=='silent'){
  progress('Preparing synchronized audio',1);
  const blob=options.source==='piano'?await renderGrandPiano(plan.notes,plan.duration,'both',signal,p=>progress('Preparing acoustic piano',Math.round(p*.24))):song.blob;
  check(signal);
  const ctx=new OfflineAudioContext(2,1,48000),decoded=await ctx.decodeAudioData(await blob.arrayBuffer());check(signal);sampleRate=decoded.sampleRate;
  const offset=options.source==='original'?Math.round(options.start*sampleRate):0,length=Math.ceil(plan.videoDuration*sampleRate);
  pcm=Array.from({length:Math.min(2,decoded.numberOfChannels)},(_,c)=>{const samples=new Float32Array(length);samples.set(decoded.getChannelData(c).subarray(offset,offset+Math.min(length,Math.ceil(plan.duration*sampleRate))));return samples;});
 }
 progress('Encoding MP4 video',25);check(signal);
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./videoExport.worker.js',import.meta.url),{type:'module'});let done=false;
  const finish=(error,blob)=>{if(done)return;done=true;worker.terminate();signal.removeEventListener('abort',cancel);error?reject(error):resolve(blob);};
  const cancel=()=>finish(new DOMException('Cancelled','AbortError'));signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)return cancel();
  worker.onerror=e=>finish(Error(e.message||'Video encoder failed.'));worker.onmessage=({data})=>{if(data.error)finish(Error(data.error));else if(data.buffer){progress('Video ready',100);finish(null,new Blob([data.buffer],{type:'video/mp4'}));}else progress(data.message||'Encoding MP4 video',25+Math.round(data.progress*.74));};
  worker.postMessage({plan,options,pcm,sampleRate,title:song.title},pcm?pcm.map(x=>x.buffer):[]);
 });
}
