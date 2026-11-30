import React,{useEffect,useMemo,useRef,useState} from 'react';
import * as Popover from '@radix-ui/react-popover';
import {Library,ChevronDown,Search,Heart,Trash2,Music2,Plus,Check,X,BookOpen} from 'lucide-react';
import {Button,Input} from './components/ui/controls';
import {fmt} from './music.js';
export default function LibraryDropdown({songs,currentId,disabled,onOpenSong,onFavorite,onDelete,onImport,onImportScore}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[favorites,setFavorites]=useState(false);
 const search=useRef(null);
 const filtered=useMemo(()=>{const q=query.trim().toLocaleLowerCase();return songs.filter(s=>(!favorites||s.favorite)&&(!q||[s.title,s.artist,s.provider].some(v=>String(v||'').toLocaleLowerCase().includes(q))));},[songs,query,favorites]);
 useEffect(()=>{const media=matchMedia('(max-width:750px)'),close=()=>{if(media.matches)setOpen(false);};media.addEventListener('change',close);return()=>media.removeEventListener('change',close);},[]);
 function select(fn){setOpen(false);fn();}
 return <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
  <Popover.Trigger asChild><Button className={'desktop-library-trigger'+(open?' selected':'')} aria-label="Library" title="Song library"><Library size={17}/><span>Library</span><ChevronDown className="library-chevron" size={13}/></Button></Popover.Trigger>
  <Popover.Portal container={document.fullscreenElement||undefined}><Popover.Content aria-label="Song Library" className="vk-popover library-dropdown" align="end" sideOffset={8} collisionPadding={10} onOpenAutoFocus={e=>{e.preventDefault();search.current?.focus();}}>
   <div className="library-dropdown-head"><div><strong>Library</strong><small>{songs.length} {songs.length===1?'song':'songs'} saved on this device</small></div><Button aria-label="Close library" className="library-close" onClick={()=>setOpen(false)}><X size={15}/></Button></div>
   <div className="library-dropdown-search"><div className="library-search-field"><Search size={17}/><Input ref={search} aria-label="Search saved songs" placeholder="Search songs or artists" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&filtered.length===1&&!disabled){e.preventDefault();select(()=>onOpenSong(filtered[0]));}}}/>{query&&<Button className="library-clear-search" aria-label="Clear search" onClick={()=>{setQuery('');search.current?.focus();}}><X size={13}/></Button>}</div><Button aria-label="Filter favorites" title="Favorites" aria-pressed={favorites} className={favorites?'selected':''} onClick={()=>setFavorites(x=>!x)}><Heart size={15} fill={favorites?'currentColor':'none'}/></Button></div>
   <div className="library-section-label">{query.trim()?'Search results':favorites?'Favorites':'Recently saved'}</div><div className="library-dropdown-list" aria-label="Saved songs">{filtered.map(s=><div className={'library-dropdown-row'+(s.id===currentId?' current':'')} key={s.id}>
    <Button className="songopen" aria-current={s.id===currentId?'true':undefined} disabled={disabled} onClick={()=>select(()=>onOpenSong(s))}><span className="library-mini-art"><Music2 size={16}/></span><span className="library-song-label"><strong>{s.title}</strong><small>{[s.artist,fmt(s.duration),s.notes.length+' notes'].filter(Boolean).join(' · ')}</small></span>{s.id===currentId&&<Check className="library-current-check" size={15}/>}</Button>
    <Button aria-label={'Favorite '+s.title} aria-pressed={!!s.favorite} disabled={disabled} onClick={()=>onFavorite(s)}><Heart size={15} fill={s.favorite?'#ef73a4':'none'}/></Button>
    <Button aria-label={'Delete '+s.title} disabled={disabled} onClick={()=>select(()=>onDelete(s))}><Trash2 size={15}/></Button>
   </div>)}{!filtered.length&&<div className="library-dropdown-empty"><span className="library-empty-icon">{songs.length?<Search size={23}/>:<Music2 size={24}/>}</span><strong>{songs.length?'No matching songs.':'No saved songs yet.'}</strong><small>{songs.length?'Try another title or artist.':'Import a recording to start your collection.'}</small></div>}</div>
   <div className="library-dropdown-footer"><Button className="library-import" disabled={disabled} onClick={()=>select(onImport)}><Plus size={15}/> Import audio</Button><Button className="library-score-import" disabled={disabled} onClick={()=>select(onImportScore)}><BookOpen size={15}/> Import score</Button></div>
  </Popover.Content></Popover.Portal>
 </Popover.Root>;
}
