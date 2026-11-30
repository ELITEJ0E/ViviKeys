// User-initiated recording of authorized audio from a selected browser tab.
// The browser owns the permission picker. Video is never encoded or saved.
export const MAX_RECORDING_SECONDS=590;
export const MAX_RECORDING_BYTES=80*1024*1024;
export function canRecordTabAudio(){return !!(globalThis.isSecureContext&&globalThis.navigator?.mediaDevices?.getDisplayMedia&&globalThis.MediaRecorder&&globalThis.MediaStream);}
export async function startTabRecording({signal,onFinish,onError,onTick=()=>{},mediaDevices=globalThis.navigator?.mediaDevices,Recorder=globalThis.MediaRecorder,Stream=globalThis.MediaStream}){
 if(!mediaDevices?.getDisplayMedia||!Recorder||!Stream)throw Error('Tab audio recording requires a supported desktop browser over HTTPS.');
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 // Invoke directly from the user's Start button, before any other await.
 const share=await mediaDevices.getDisplayMedia({video:true,audio:true,preferCurrentTab:false,selfBrowserSurface:'exclude',systemAudio:'exclude',surfaceSwitching:'exclude'});
 const tracks=share.getTracks(),release=()=>tracks.forEach(t=>t.stop());
 if(signal?.aborted){release();throw new DOMException('Cancelled','AbortError');}
 const audio=share.getAudioTracks().filter(t=>t.readyState==='live');
 if(!audio.length){release();throw Error('No tab audio was shared. Select a browser tab and enable its Share tab audio option.');}
 // Do not record the selected screen/window or microphone. The video track
 // stays alive only because the display capture API requires a visual source.
 const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>Recorder.isTypeSupported?.(t));
 let recorder;try{recorder=new Recorder(new Stream(audio),{...(mime?{mimeType:mime}:{}),audioBitsPerSecond:160000});}catch(e){release();throw e;}
 let chunks=[],size=0,timer=null,deadline=null,settled=false,discard=false,stopping=false,started=performance.now();
 function cleanup(){clearInterval(timer);clearTimeout(deadline);signal?.removeEventListener('abort',cancel);for(const t of tracks)t.removeEventListener('ended',stop);release();}
 function fail(error){if(settled)return;settled=true;discard=true;chunks=[];try{if(recorder.state!=='inactive')recorder.stop();}catch{}cleanup();onError(error);}
 function stop(){if(settled||stopping)return;stopping=true;clearInterval(timer);clearTimeout(deadline);try{if(recorder.state!=='inactive')recorder.stop();else if(!settled){settled=true;cleanup();if(!discard)onError(Error('Recording ended before audio was received.'));}}catch(e){fail(e);}}
 function cancel(){if(settled)return;discard=true;settled=true;chunks=[];try{if(recorder.state!=='inactive')recorder.stop();}catch{}cleanup();}
 recorder.ondataavailable=e=>{if(settled||discard||!e.data?.size)return;size+=e.data.size;if(size>MAX_RECORDING_BYTES){fail(Error('Recording exceeds 80 MB. Record a shorter section.'));return;}chunks.push(e.data);};
 recorder.onerror=e=>fail(e.error||Error('Tab audio recording failed.'));
 recorder.onstop=()=>{if(settled)return;settled=true;cleanup();if(discard)return;const blob=new Blob(chunks,{type:recorder.mimeType||chunks[0]?.type||'audio/webm'});chunks=[];if(!blob.size||performance.now()-started<250){onError(Error('No usable recording. Play some audio and record again.'));return;}onFinish(blob);};
 for(const t of tracks)t.addEventListener('ended',stop);
 signal?.addEventListener('abort',cancel,{once:true});
 try{recorder.start(1000);started=performance.now();}catch(e){cancel();throw e;}
 if(signal?.aborted){cancel();throw new DOMException('Cancelled','AbortError');}
 timer=setInterval(()=>onTick(Math.min(MAX_RECORDING_SECONDS,Math.floor((performance.now()-started)/1000))),250);
 deadline=setTimeout(stop,MAX_RECORDING_SECONDS*1000);
 return {stop,cancel};
}
