import {Output,Mp3OutputFormat,BufferTarget,AudioSampleSource,AudioSample} from 'mediabunny';
import {registerMp3Encoder} from '@mediabunny/mp3-encoder';
self.onmessage=async({data:{channels,rate}})=>{
 let output;
 try{
  registerMp3Encoder();
  const target=new BufferTarget();output=new Output({format:new Mp3OutputFormat(),target});
  const source=new AudioSampleSource({codec:'mp3',bitrate:160000});output.addAudioTrack(source);await output.start();
  const length=channels[0].length;let last=-1;
  for(let i=0;i<length;i+=4096){const count=Math.min(4096,length-i),data=new Float32Array(count*channels.length);for(let c=0;c<channels.length;c++)data.set(channels[c].subarray(i,i+count),c*count);
   const sample=new AudioSample({data,format:'f32-planar',sampleRate:rate,numberOfChannels:channels.length,timestamp:i/rate});
   try{await source.add(sample);}finally{sample.close();}
   const p=Math.floor((i+count)/length*95);if(p!==last){last=p;self.postMessage({progress:p});}
  }
  source.close();await output.finalize();const buffer=target.buffer;if(!buffer?.byteLength)throw Error('Empty MP3 output.');self.postMessage({buffer},[buffer]);
 }catch(e){try{await output?.cancel();}catch{}self.postMessage({error:e.message||'MP3 encoding failed.'});}
};
