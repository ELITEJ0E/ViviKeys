// Parse a single HTTPS link, including QQ Music's copied share caption.
export function musicLink(text){
 const input=String(text||'').trim();
 const match=input.match(/https:\/\/[^\s<>"'《》【】（）]+/i);
 if(!match)throw Error('Paste a song link or a QQ Music share message.');
 const url=new URL(match[0].replace(/[，。！？、；,.)]+$/u,''));
 if(url.protocol!=='https:'||url.username||url.password||url.port)throw Error('Enter a public HTTPS music URL.');
 return url.href;
}
export function isQQMusic(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='y.qq.com'||u.hostname.endsWith('.y.qq.com'));}catch{return false;}}

export function youtubeVideoId(value){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 const h=u.hostname,parts=u.pathname.split('/').filter(Boolean);let id=null;
 if(h==='youtu.be')id=parts[0];
 else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(h)){
  if(parts[0]==='watch')id=u.searchParams.get('v');else if(['shorts','embed','live','v'].includes(parts[0]))id=parts[1];
 }
 return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:null;
 }catch{return null;}
}
export function canonicalMusicLink(value){const link=musicLink(value),id=youtubeVideoId(link),suno=sunoClipId(link),spotify=spotifyTrackId(link);return id?'https://www.youtube.com/watch?v='+id:suno?'https://suno.com/song/'+suno:spotify?'https://open.spotify.com/track/'+spotify:link;}

export function sunoClipId(value){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||!['suno.com','www.suno.com','suno.ai','www.suno.ai'].includes(u.hostname))return null;return u.pathname.match(/^\/(?:song|embed)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i)?.[1]?.toLowerCase()||null;}catch{return null;}}


export function spotifyTrackId(value){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname!=='open.spotify.com')return null;
 return u.pathname.match(/^\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(?:embed\/)?track\/([A-Za-z0-9]{22})\/?$/i)?.[1]||null;
 }catch{return null;}
}
export function referenceFor(value){
 const youtube=youtubeVideoId(value);if(youtube)return {id:youtube,provider:'YouTube',source:'https://www.youtube.com/watch?v='+youtube,embed:'https://www.youtube-nocookie.com/embed/'+youtube};
 const spotify=spotifyTrackId(value);if(spotify)return {id:spotify,provider:'Spotify',source:'https://open.spotify.com/track/'+spotify,embed:'https://open.spotify.com/embed/track/'+spotify};
 return null;
}
