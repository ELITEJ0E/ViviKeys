import React,{useEffect,useRef,useState} from 'react';
import {AudioLines,Monitor,Square} from 'lucide-react';
import {Button,Input,Modal} from './components/ui/controls';
import {canRecordTabAudio,startTabRecording,MAX_RECORDING_SECONDS} from './tabRecording.js';
import {fmt} from './music.js';
export default function TabRecording({onClose,onImport}){
 const [supported]=useState(canRecordTabAudio),[allowed,setAllowed]=useState(false),[title,setTitle]=useState(''),[phase,setPhase]=useState('idle'),[seconds,setSeconds]=useState(0),[error,setError]=useState('');
 const controller=useRef(null),session=useRef(null),pending=useRef(false);
 useEffect(()=>()=>{controller.current?.abort();session.current?.cancel();},[]);
 function close(){controller.current?.abort();session.current?.cancel();onClose();}
 async function begin(){
  if(!allowed||phase!=='idle'||!supported||pending.current)return;
  pending.current=true;const c=new AbortController();controller.current=c;setError('');setSeconds(0);setPhase('requesting');
  const recordingTitle=title.trim()||'Tab recording '+new Date().toLocaleString();
  const failure=e=>{if(c.signal.aborted)return;pending.current=false;session.current=null;setPhase('idle');setError(e.name==='NotAllowedError'?'Sharing was cancelled or denied. You can try again.':e.message||'Could not record tab audio.');};
  try{const result=await startTabRecording({signal:c.signal,onTick:setSeconds,onError:failure,onFinish:b=>{
   if(c.signal.aborted)return;pending.current=false;session.current=null;
   // Stop or the browser's Stop sharing action immediately imports the
   // audio. No intermediate preview, extra button or associated blocked URL.
   onImport({blob:b,title:recordingTitle,source:'',provider:'Tab recording',sourceType:'audio',userAttached:true});
  }});if(c.signal.aborted){result.cancel();return;}if(pending.current){session.current=result;setPhase('recording');}}catch(e){failure(e);}
 }
 function finish(){if(!session.current)return;setPhase('stopping');session.current.stop();}
 return <Modal open onClose={close} title="Record tab audio" description="Record an audio source you have permission to record and analyze.">
  <div className="tab-capture-info"><span className="tab-capture-icon"><Monitor size={23}/></span><div><strong>Record, then analyze</strong><small>Choose a permitted audio source in a separate browser tab. Only shared audio is saved. Analysis begins automatically when recording stops.</small></div></div>
  {!supported&&<p role="alert">Tab audio sharing is unavailable here. Use desktop Chrome or Edge, or upload a recording instead.</p>}
  {phase==='idle'&&<><label>Recording title (optional)<Input aria-label="Recording title" placeholder="Automatic title" value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="tab-capture-consent"><input type="checkbox" checked={allowed} onChange={e=>setAllowed(e.target.checked)}/>I have permission to record and analyze this audio.</label><small>Choose a tab and enable Share tab audio. Maximum {Math.floor(MAX_RECORDING_SECONDS/60)}:{String(MAX_RECORDING_SECONDS%60).padStart(2,'0')}.</small><Button className="primary" disabled={!allowed||!supported} onClick={begin}><AudioLines size={16}/> Start recording</Button></>}
  {phase==='requesting'&&<div role="status" className="tab-capture-status">Choose an audio source in your browser's sharing dialog.</div>}
  {(phase==='recording'||phase==='stopping')&&<><div role="status" className="tab-capture-status"><span className="tab-record-dot"/><strong>{phase==='stopping'?'Preparing recording…':'Recording shared audio'}</strong><span>{fmt(seconds)}</span></div><small>Stop here or use the browser's Stop sharing button. ViviKeys will analyze the recording automatically.</small><Button disabled={phase==='stopping'} className="primary" onClick={finish}><Square size={15}/> Stop &amp; analyze</Button></>}
  {error&&<p role="alert" className="tab-capture-error">{error}</p>}
  <small>Audio is processed locally. Protected or restricted streams are not unlocked by this feature.</small>
 </Modal>;
}
