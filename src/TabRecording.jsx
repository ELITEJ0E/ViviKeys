import React,{useEffect,useRef,useState} from 'react';
import {AudioLines,Monitor,Square,Check,RotateCcw} from 'lucide-react';
import {Button,Input,Modal} from './components/ui/controls';
import {canRecordTabAudio,startTabRecording,MAX_RECORDING_SECONDS} from './tabRecording.js';
import {fmt} from './music.js';
export default function TabRecording({onClose,onImport}){
 const [supported]=useState(canRecordTabAudio),[allowed,setAllowed]=useState(false),[title,setTitle]=useState('Tab recording'),[phase,setPhase]=useState('idle'),[seconds,setSeconds]=useState(0),[error,setError]=useState(''),[recording,setRecording]=useState(null),[preview,setPreview]=useState('');
 const controller=useRef(null),session=useRef(null);
 useEffect(()=>()=>{controller.current?.abort();session.current?.cancel();},[]);
 useEffect(()=>{if(!recording){setPreview('');return;}const url=URL.createObjectURL(recording);setPreview(url);return()=>URL.revokeObjectURL(url);},[recording]);
 function close(){controller.current?.abort();session.current?.cancel();onClose();}
 function reset(){controller.current?.abort();session.current?.cancel();session.current=null;setRecording(null);setSeconds(0);setError('');setPhase('idle');}
 async function begin(){
  if(!allowed||phase!=='idle'||!supported)return;
  const c=new AbortController();controller.current=c;setError('');setSeconds(0);setPhase('requesting');
  const failure=e=>{if(c.signal.aborted)return;session.current=null;setPhase('idle');setError(e.name==='NotAllowedError'?'Sharing was cancelled or denied. You can try again.':e.message||'Could not record tab audio.');};
  try{const result=await startTabRecording({signal:c.signal,onTick:setSeconds,onError:failure,onFinish:b=>{if(c.signal.aborted)return;session.current=null;setRecording(b);setPhase('ready');}});if(c.signal.aborted){result.cancel();return;}session.current=result;setPhase('recording');}catch(e){failure(e);}
 }
 function finish(){if(!session.current)return;setPhase('stopping');session.current.stop();}
 return <Modal open onClose={close} title="Record tab audio" description="Import a recording you have permission to analyze.">
  <div className="tab-capture-info"><span className="tab-capture-icon"><Monitor size={23}/></span><div><strong>Browser audio capture</strong><small>Choose an authorized audio source in a separate browser tab. Only its shared audio is recorded, never the screen image or microphone.</small></div></div>
  {!supported&&<p role="alert">Tab audio sharing is unavailable here. Use desktop Chrome or Edge, or upload a recording instead.</p>}
  {phase==='idle'&&<><label className="tab-capture-consent"><input type="checkbox" checked={allowed} onChange={e=>setAllowed(e.target.checked)}/>I have permission to record and analyze this audio.</label><small>In the browser picker, choose a tab and enable Share tab audio. Record up to {Math.floor(MAX_RECORDING_SECONDS/60)} minutes {MAX_RECORDING_SECONDS%60} seconds.</small><Button className="primary" disabled={!allowed||!supported} onClick={begin}><AudioLines size={16}/> Start recording</Button></>}
  {phase==='requesting'&&<div role="status" className="tab-capture-status">Choose an audio source in your browser's sharing dialog.</div>}
  {(phase==='recording'||phase==='stopping')&&<><div role="status" className="tab-capture-status"><span className="tab-record-dot"/><strong>{phase==='stopping'?'Preparing recording…':'Recording shared audio'}</strong><span>{fmt(seconds)}</span></div><small>Switch to your selected source and play the audio. Stop recording here or stop sharing in your browser.</small><Button disabled={phase==='stopping'} className="primary" onClick={finish}><Square size={15}/> Stop recording</Button></>}
  {phase==='ready'&&<><label>Recording title<Input aria-label="Recording title" value={title} onChange={e=>setTitle(e.target.value)}/></label>{preview&&<audio className="tab-capture-preview" controls src={preview} preload="metadata"/>}<div className="tab-capture-actions"><Button onClick={reset}><RotateCcw size={15}/> Record again</Button><Button className="primary" onClick={()=>onImport({blob:recording,title:title.trim()||'Tab recording',source:'',provider:'Tab recording',sourceType:'audio',userAttached:true})}><Check size={16}/> Analyze recording</Button></div></>}
  {error&&<p role="alert" className="tab-capture-error">{error}</p>}
  <small>Recording and analysis stay on your device. This does not unlock protected streams or change a provider's permissions.</small>
 </Modal>;
}
