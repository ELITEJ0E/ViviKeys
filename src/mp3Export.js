export async function encodePianoMp3(wav,signal,onProgress=()=>{}){
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 const ctx=new OfflineAudioContext(2,1,44100),decoded=await ctx.decodeAudioData(await wav.arrayBuffer());
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 const channels=Array.from({length:Math.min(decoded.numberOfChannels,2)},(_,i)=>decoded.getChannelData(i).slice());
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./mp3Export.worker.js',import.meta.url),{type:'module'});let done=false;
  const finish=(err,blob)=>{if(done)return;done=true;worker.terminate();signal.removeEventListener('abort',cancel);err?reject(err):resolve(blob);};
  const cancel=()=>finish(new DOMException('Cancelled','AbortError'));signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)return cancel();
  worker.onerror=e=>finish(Error(e.message||'MP3 worker failed.'));
  worker.onmessage=({data})=>{if(data.error)finish(Error(data.error));else if(data.buffer)finish(null,new Blob([data.buffer],{type:'audio/mpeg'}));else onProgress(data.progress);};
  worker.postMessage({channels,rate:decoded.sampleRate},channels.map(c=>c.buffer));
 });
}
