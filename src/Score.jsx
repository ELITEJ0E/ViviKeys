import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Minus,Plus,LocateFixed,Printer} from 'lucide-react';
import {Button} from './components/ui/controls';
import {musicXML} from './music.js';
const fitZoom=()=>window.innerWidth<=750?.72:.68;
const timestamp=c=>Number(c.Iterator.CurrentSourceTimestamp.RealValue);
function getPositions(cursor){
 cursor.reset();const out=[];const it=cursor.Iterator;
 for(let i=0;!it.EndReached&&i<100000;i++){const stamp=timestamp(cursor);if(!Number.isFinite(stamp))break;out.push(stamp);it.moveToNext();}
 cursor.reset();return out;
}
function findPosition(stamps,target){let lo=0,hi=stamps.length;while(lo<hi){const mid=(lo+hi)>>1;if(stamps[mid]<=target+1e-7)lo=mid+1;else hi=mid;}return Math.max(0,lo-1);}
function Score({song,time,playing,active=true,fullscreenActions}){
 const ref=useRef(null),viewport=useRef(null),engine=useRef(null),positions=useRef([]),index=useRef(0),lastWidth=useRef(0),latest=useRef({time,playing,active});
 latest.current={time,playing,active};
 const [error,setError]=useState(''),[ready,setReady]=useState(false),[revision,setRevision]=useState(0),[zoom,setZoom]=useState(fitZoom),[follow,setFollow]=useState(true);
 const bpm=Number.isFinite(song?.harmony?.estimatedBpm)&&song.harmony.estimatedBpm>0?song.harmony.estimatedBpm:120;
 function locate(force=false){
  const c=engine.current?.cursor?.cursorElement,v=viewport.current;if(!c||!v)return;
  const r=c.getBoundingClientRect(),b=v.getBoundingClientRect();
  if(!r.height)return;
  if(force||r.top<b.top+16||r.bottom>b.bottom-16){
   const top=v.scrollTop+r.top-b.top-Math.max(12,(v.clientHeight-r.height)*.32);
   v.scrollTo({top:Math.max(0,top),behavior:'instant'});
  }
 }
 function sync(t,shouldFollow,force=false){
  const s=engine.current,c=s?.cursor,stamps=positions.current;if(!c||!stamps.length)return;
  const target=findPosition(stamps,Math.max(0,t)*bpm/240);
  if(target<index.current){c.reset();index.current=0;}
  if(target!==index.current||force){while(index.current<target&&!c.Iterator.EndReached){c.Iterator.moveToNext();index.current++;}c.update();}
  const el=c.cursorElement;if(el){el.style.zIndex='3';el.style.pointerEvents='none';el.setAttribute('data-score-cursor','true');el.setAttribute('data-score-time',String(stamps[index.current]*240/bpm));}
  if(shouldFollow)locate(force);
 }
 useEffect(()=>{
  let disposed=false;setError('');setReady(false);engine.current=null;positions.current=[];index.current=0;
  const box=ref.current;box.replaceChildren();box.dataset.renderCount='0';if(!song?.notes.length)return;
  const host=document.createElement('div');host.className='score-engraving';box.append(host);
  (async()=>{try{
   const {OpenSheetMusicDisplay}=await import('opensheetmusicdisplay');if(disposed)return;
   const s=new OpenSheetMusicDisplay(host,{autoResize:false,drawTitle:false,drawCredits:false,drawPartNames:false,drawPartAbbreviations:false,drawingParameters:'compacttight',followCursor:false,autoBeam:true,cursorsOptions:[{type:0,color:'#368df4',alpha:.32,follow:false}]});
   await s.load(musicXML(song.notes,{title:song.title,bpm,meter:song.harmony?.timeSignature,key:song.harmony?.key,duration:song.duration}));
   if(disposed)return;engine.current=s;setReady(true);
  }catch(e){if(!disposed)setError(e.message);}})();
  return()=>{disposed=true;host.remove();engine.current=null;};
 },[song,bpm]);
 useLayoutEffect(()=>{
  if(!ready||!engine.current)return;const s=engine.current;
  function render(){try{
   if(!ref.current?.clientWidth)return;
   s.Zoom=zoom;s.render();ref.current.dataset.renderCount=String(Number(ref.current.dataset.renderCount||0)+1);s.cursor.wantedZIndex=3;s.cursor.show();positions.current=getPositions(s.cursor);index.current=0;
   if(latest.current.active)sync(latest.current.time,latest.current.playing&&follow,true);setRevision(v=>v+1);
  }catch(e){setError('Could not render score: '+e.message);}}
  render();lastWidth.current=ref.current.clientWidth;
  let timer;const ro=new ResizeObserver(()=>{const width=ref.current?.clientWidth||0;if(width&&Math.abs(width-lastWidth.current)>2){lastWidth.current=width;clearTimeout(timer);timer=setTimeout(render,120);}});ro.observe(ref.current);
  return()=>{ro.disconnect();clearTimeout(timer);};
 },[ready,zoom,song]);
 useEffect(()=>{if(!ready||!active)return;try{sync(time,playing&&follow);}catch(e){setError('Score tracking failed: '+e.message);}},[time,playing,follow,ready,revision,active]);
 const changeZoom=v=>setZoom(Math.max(.45,Math.min(1.25,Math.round(v*100)/100)));
 return <div className="score"><div className="scorebar"><div className="score-info"><strong>Sheet music</strong><span>Estimated notation · sixteenth-note grid</span></div><div className="score-actions"><Button aria-label="Zoom out" disabled={!ready||zoom<=.45} onClick={()=>changeZoom(zoom-.1)}><Minus size={15}/></Button><Button aria-label="Fit score" disabled={!ready} onClick={()=>setZoom(fitZoom())}>{Math.round(zoom*100)}%</Button><Button aria-label="Zoom in" disabled={!ready||zoom>=1.25} onClick={()=>changeZoom(zoom+.1)}><Plus size={15}/></Button><Button aria-label="Follow playback" aria-pressed={follow} className={follow?'score-follow active':''} onClick={()=>{setFollow(v=>!v);if(!follow)locate(true);}}><LocateFixed size={15}/><span>Follow</span></Button><Button aria-label="Jump to playing note" disabled={!ready} onClick={()=>locate(true)}>Now</Button><Button aria-label="Print score" disabled={!ready} onClick={()=>window.print()}><Printer size={15}/><span>Print</span></Button>{fullscreenActions}</div></div>
 <div className="score-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable sheet music">{!song?.notes.length&&<p className="score-empty">Import a recording to generate sheet music.</p>}{song?.notes.length>0&&!ready&&!error&&<p className="score-empty" role="status">Preparing sheet music…</p>}{error&&<p className="score-empty" role="alert">{error}. Export MusicXML instead.</p>}<div ref={ref} className="score-host"/></div></div>;
}

export default React.memo(Score);
