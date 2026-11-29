import {Output,Mp4OutputFormat,BufferTarget,CanvasSource,AudioSampleSource,AudioSample,canEncodeVideo,canEncodeAudio} from 'mediabunny';
import {paintRoll,indexRollNotes} from './rollPainter.js';
let output;
self.onmessage=async({data})=>{
 try{
  const {plan,options,pcm,sampleRate,title}=data,{width,height,frames,fps,videoDuration}=plan,bitrate=options.resolution===1080?(fps===60?6e6:4e6):(fps===60?3e6:2e6);
  if(!await canEncodeVideo('avc',{width,height,bitrate}))throw Error('This browser cannot encode H.264 MP4 at the chosen size. Try 720p / 30 FPS in an updated Chrome, Edge or Safari browser.');
  if(pcm&&!await canEncodeAudio('aac')){const {registerAacEncoder}=await import('@mediabunny/aac-encoder');registerAacEncoder();}
  const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d',{alpha:false}),target=new BufferTarget();
  if(!ctx)throw Error('Cannot create video drawing surface.');
  output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target});
  const video=new CanvasSource(canvas,{codec:'avc',bitrate,latencyMode:'quality',keyFrameInterval:2});
  output.addVideoTrack(video,{frameRate:fps});
  const audio=pcm?new AudioSampleSource({codec:'aac',bitrate:128000}):null;if(audio)output.addAudioTrack(audio);
  output.setMetadataTags({title:title+' · ViviKeys practice'});
  await output.start();
  const indexed=indexRollNotes(plan.notes),header=Math.round(height*.067),rollH=height-header,kh=Math.round(rollH*.18),light=options.theme==='light';
  const nFrames=pcm?Math.round(videoDuration*sampleRate):0;
  // Interleave audio and video writes, bounded audio chunks and one frame at
  // a time. Timestamps derive only from frame/sample index, not wall time.
  let sampleOffset=0,last=-1;
  for(let i=0;i<frames;i++){
   const t=i/fps;
   ctx.fillStyle=light?'#fff':'#101219';ctx.fillRect(0,0,width,header);
   ctx.font='600 '+Math.round(header*.34)+'px system-ui';ctx.fillStyle=light?'#172033':'#f5f5f7';ctx.textAlign='left';ctx.textBaseline='middle';
   ctx.fillText(title.slice(0,140),width*.025,header*.38,width*.72);
   ctx.font=Math.round(header*.25)+'px system-ui';ctx.fillStyle=light?'#5a687c':'#b2bdcf';ctx.fillText('ViviKeys  ·  '+options.speed+'×  ·  '+(options.hand==='both'?'Both hands':options.hand==='left'?'Left hand':'Right hand'),width*.025,header*.76);
   ctx.textAlign='right';const sec=Math.min(plan.duration,t);ctx.fillText(Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0'),width*.975,header*.5);
   ctx.save();ctx.translate(0,header);ctx.textBaseline='alphabetic';paintRoll(ctx,{w:width,h:rollH,kh,all:plan.all,x:plan.left,t,ahead:options.ahead/plan.speed,labels:options.labels,light,bpm:plan.bpm,railWidth:plan.railWidth,target:plan.domain,...indexed});ctx.restore();
   await video.add(t,1/fps,{keyFrame:i%(fps*2)===0});
   if(audio){const until=Math.min(nFrames,Math.round((i+1)/fps*sampleRate));while(sampleOffset<until){const count=Math.min(4096,until-sampleOffset),data=new Float32Array(count*pcm.length);for(let c=0;c<pcm.length;c++){const part=pcm[c].subarray(sampleOffset,sampleOffset+count);data.set(part,c*count);}const sample=new AudioSample({data,format:'f32-planar',numberOfChannels:pcm.length,sampleRate,timestamp:sampleOffset/sampleRate});try{await audio.add(sample);}finally{sample.close();}sampleOffset+=count;}}
   const pct=Math.floor((i+1)/frames*94);if(pct!==last){last=pct;self.postMessage({progress:pct});}
  }
  video.close();audio?.close();self.postMessage({progress:97,message:'Finalizing MP4'});
  await output.finalize();const buffer=target.buffer;if(!buffer?.byteLength)throw Error('MP4 encoder returned an empty file.');
  self.postMessage({buffer},[buffer]);
 }catch(e){try{await output?.cancel();}catch{}self.postMessage({error:e.message||'Video export failed.'});}
};
