import React,{useEffect,useRef,useState} from 'react';
import {Download,Film} from 'lucide-react';
import {Button,SelectField,Input,Modal,ProgressBar} from './components/ui/controls';
import {fmt} from './music.js';
import {videoPlan,SPEEDS} from './videoExportPlan.js';
export default function VideoExport({song,initialSpeed,hand,theme,labels,ahead,snapshot,onClose,loopStart,loopEnd}){
 const [speed,setSpeed]=useState(SPEEDS.includes(initialSpeed)?initialSpeed:1),[fps,setFps]=useState(60),[resolution,setResolution]=useState(1080),[orientation,setOrientation]=useState('landscape'),[keyboard,setKeyboard]=useState('fit'),[which,setWhich]=useState(hand),[source,setSource]=useState('piano'),[start,setStart]=useState(0),[end,setEnd]=useState(song.duration),[state,setState]=useState(null),[error,setError]=useState(''),[result,setResult]=useState(null);
 const job=useRef(null),urlRef=useRef(null);
 useEffect(()=>()=>{job.current?.abort();if(urlRef.current)URL.revokeObjectURL(urlRef.current);},[]);
 const options={speed,fps,resolution,orientation,keyboard,hand:which,source,start:Number(start),end:Number(end),theme:theme==='system'?(matchMedia('(prefers-color-scheme:light)').matches?'light':'dark'):theme,labels,ahead,snapshot};
 let plan,invalid='';try{plan=videoPlan(song,options);}catch(e){invalid=e.message;}
 async function run(){if(!plan||job.current)return;const controller=new AbortController();job.current=controller;setError('');setState({message:'Preparing export',p:0});if(urlRef.current){URL.revokeObjectURL(urlRef.current);urlRef.current=null;}setResult(null);
 try{const {exportRollVideo}=await import('./videoExport.js');const blob=await exportRollVideo(song,options,controller.signal,(message,p)=>setState(prev=>({message,p:Math.max(prev?.p||0,p)})));if(controller.signal.aborted)return;const url=URL.createObjectURL(blob);urlRef.current=url;setResult({url,size:blob.size,name:(song.title||'ViviKeys').replace(/[^\p{L}\p{N} ._-]/gu,'_')+' - piano roll '+speed+'x.mp4'});}
 catch(e){if(!controller.signal.aborted)setError(e.message||'Export failed.');}finally{if(job.current===controller){job.current=null;setState(null);}}}
 const busy=!!state;
 const close=()=>{job.current?.abort();onClose();};
 return <Modal open onClose={close} title="Export piano roll video" description="Create a synchronized practice MP4 on this device."><div className="video-export-info"><Film size={20}/><div><strong>{song.title}</strong><small>{plan?plan.width+' × '+plan.height+' · '+fps+' FPS · '+fmt(plan.videoDuration):'Choose export settings'}</small></div></div>
 <div className="video-export-grid">
 <label>Speed<SelectField aria-label="Video export speed" value={speed} disabled={busy} onChange={e=>{const s=+e.target.value;setSpeed(s);if(s!==1&&source==='original')setSource('piano');}}>{SPEEDS.map(s=><option key={s} value={s}>{s}×{s===1?' (normal)':''}</option>)}</SelectField></label>
 <label>Resolution<SelectField aria-label="Video resolution" value={resolution} disabled={busy} onChange={e=>setResolution(+e.target.value)}><option value={720}>720p</option><option value={1080}>1080p</option></SelectField></label>
 <label>Frame rate<SelectField aria-label="Video frame rate" value={fps} disabled={busy} onChange={e=>setFps(+e.target.value)}><option value={30}>30 FPS</option><option value={60}>60 FPS</option></SelectField></label>
 <label>Orientation<SelectField aria-label="Video orientation" value={orientation} disabled={busy} onChange={e=>setOrientation(e.target.value)}><option value="landscape">16:9 landscape</option><option value="portrait">9:16 portrait</option></SelectField></label>
 <label>Keyboard<SelectField aria-label="Video keyboard range" value={keyboard} disabled={busy} onChange={e=>setKeyboard(e.target.value)}><option value="fit">Fit song notes</option><option value="full">All 88 keys</option><option value="current" disabled={!snapshot}>Current zoom / pan</option></SelectField></label>
 <label>Practice hand<SelectField aria-label="Video practice hand" value={which} disabled={busy} onChange={e=>{setWhich(e.target.value);if(e.target.value!=='both'&&source==='original')setSource('piano');}}><option value="both">Both hands</option><option value="left">Left hand</option><option value="right">Right hand</option></SelectField></label>
 <label>Sound<SelectField aria-label="Video audio source" value={source} disabled={busy} onChange={e=>setSource(e.target.value)}><option value="piano">Decoded grand piano</option><option value="original" disabled={speed!==1||which!=='both'}>Original (1×, both hands)</option><option value="silent">Silent practice</option></SelectField></label>
 </div><div className="video-export-grid"><label>Start (seconds)<Input aria-label="Video start seconds" type="number" min={0} max={song.duration} step=".01" disabled={busy} value={start} onChange={e=>setStart(e.target.value)}/></label><label>End (seconds)<Input aria-label="Video end seconds" type="number" min={0} max={song.duration} step=".01" disabled={busy} value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
 <div className="inline"><Button disabled={busy} onClick={()=>{setStart(0);setEnd(song.duration);}}>Full song</Button>{loopStart!=null&&loopEnd>loopStart&&<Button disabled={busy} onClick={()=>{setStart(loopStart);setEnd(loopEnd);}}>Use A–B section</Button>}</div>
 <small>Slower piano exports retain the original note pitches. Current zoom may crop notes outside the selected view. Export up to 15 minutes of video per file; keep this tab open.</small>
 {invalid&&!busy&&<p className="video-export-error" role="alert">{invalid}</p>}{error&&<p className="video-export-error" role="alert">{error}</p>}
 {busy&&<div role="status"><div className="video-export-info"><span>{state.message}</span><strong>{state.p}%</strong></div><ProgressBar value={state.p}/><Button onClick={()=>job.current?.abort()}>Cancel export</Button></div>}
 {result&&<div className="video-export-result"><video controls playsInline preload="metadata" src={result.url}/><a className="vk-button primary" href={result.url} download={result.name}><Download size={16}/> Download MP4 · {(result.size/1048576).toFixed(1)} MB</a></div>}
 <Button className="primary" disabled={busy||!plan} onClick={run}><Film size={16}/>{result?'Export again':'Export MP4'}</Button></Modal>;
}
