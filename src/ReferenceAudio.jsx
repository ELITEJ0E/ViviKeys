import React,{useState} from 'react';
import {ExternalLink,Play,RefreshCw,Upload,X} from 'lucide-react';
import {Button} from './components/ui/controls';
export default function ReferenceAudio({reference,disabled,onClose,onRetry,onAttach}){
 const [show,setShow]=useState(false),youtube=reference.provider==='YouTube';
 return <section className="youtube-fallback glass reference-panel" aria-label={reference.provider+' audio reference'}>
  <div className="reference-header"><div><strong>{youtube?'YouTube audio unavailable':'Spotify listening reference'}</strong><small>{youtube?'The audio service could not provide a recording.':'Spotify does not provide raw audio for transcription.'} Use the player as a reference, or attach an audio file you are authorized to analyze.</small></div><Button aria-label={youtube?'Dismiss YouTube audio fallback':'Dismiss Spotify reference'} onClick={onClose}><X size={16}/></Button></div>
  <div className="reference-actions">
   <Button disabled={disabled} onClick={()=>setShow(v=>!v)} aria-expanded={show}><Play size={15}/>{show?'Hide reference player':'Show reference player'}</Button>
   <a href={reference.source} target="_blank" rel="noreferrer"><ExternalLink size={14}/>{youtube?'Open video':'Open Spotify'}</a>
   {youtube&&<Button disabled={disabled} onClick={onRetry}><RefreshCw size={14}/>Retry audio</Button>}
   <label className="upload"><Upload size={15}/>Attach audio<input aria-label={'Attach authorized '+reference.provider+' audio'} type="file" accept="audio/*,video/*,.flac,.m4a" disabled={disabled} onChange={e=>{const file=e.target.files[0];e.target.value='';if(file){setShow(false);onAttach(file);}}}/></label>
  </div>
  {show&&<div className="reference-preview"><iframe className={youtube?'reference-video':'reference-spotify'} src={reference.embed} title={reference.provider+' reference player'} allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/><small>Listening reference only. This player does not provide audio samples to the note detector.</small></div>}
 </section>;
}
