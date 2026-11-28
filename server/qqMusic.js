import {randomInt} from 'node:crypto';
import {isQQMusic,musicLink} from '../src/musicLinks.js';
const API='https://u.y.qq.com/cgi-bin/musicu.fcg',MAX=100*1024*1024;
const midPattern=/^[A-Za-z0-9]{14}$/;
export class QQError extends Error{constructor(message,status=502){super(message);this.status=status;}}
export function songIdentifier(url){
 const u=new URL(url);if(!isQQMusic(u.href))return null;
 if(/\/(albumDetail|playlist|taoge|singer|mv)(?:\/|$)/i.test(u.pathname))return null;
 const path=u.pathname.match(/\/(?:songDetail|song)\/([A-Za-z0-9]{14})(?:\.html)?\/?$/i);
 if(path)return {mid:path[1]};
 const fragment=new URLSearchParams(u.hash.replace(/^#\??/,''));for(const p of [u.searchParams,fragment]){
  for(const key of ['songmid','songMid','songMID','mid']){const v=p.get(key);if(midPattern.test(v||''))return {mid:v};}
  for(const key of ['songid','songId','song_id']){const v=p.get(key);if(/^\d{1,12}$/.test(v||''))return {id:Number(v)};}
 }
 return null;
}
async function boundedText(response,limit=2*1024*1024){const r=response.body?.getReader();if(!r)return '';let size=0,parts=[];try{while(true){const {value,done}=await r.read();if(done)break;size+=value.byteLength;if(size>limit)throw new QQError('QQ Music response exceeded the limit.');parts.push(value);}return Buffer.concat(parts).toString('utf8');}finally{await r.cancel().catch(()=>{});}}
export async function resolveQQLink(text,fetcher=fetch,signal){
 let url=musicLink(text);if(!isQQMusic(url))throw new QQError('Only QQ Music song links are accepted.',400);
 for(let i=0;i<6;i++){
  const found=songIdentifier(url);if(found)return found;
  const r=await fetcher(url,{redirect:'manual',signal,headers:{'Accept':'text/html','User-Agent':'Mozilla/5.0 ViviKeys/1.0'}});
  if(r.status>=300&&r.status<400){const next=r.headers.get('location');await r.body?.cancel();if(!next)break;url=new URL(next,url).href;if(!isQQMusic(url))throw new QQError('QQ Music redirected outside its supported domains.',400);continue;}
  if(!r.ok){await r.body?.cancel();throw new QQError('QQ Music share link is unavailable or expired.',404);}
  const html=await boundedText(r);
  // Only extract explicit track identifiers from QQ's returned page; never follow arbitrary embedded URLs.
  const m=html.match(/(?:["']song[Mm][Ii][Dd]["']\s*:\s*["']|[?&]songmid=)([A-Za-z0-9]{14})/);
  if(m)return {mid:m[1]};
  const canonical=html.match(/https?:\/\/(?:[a-z0-9]+\.)?y\.qq\.com\/[^\s"'<>]*?\/songDetail\/([A-Za-z0-9]{14})/i);
  if(canonical)return {mid:canonical[1]};
  break;
 }
 throw new QQError('Could not identify a QQ Music song. Copy the individual song share link, not an album or playlist.',422);
}
async function rpc(req,fetcher,signal){
 const r=await fetcher(API,{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json','Accept':'application/json','Referer':'https://y.qq.com/'},body:JSON.stringify({comm:{cv:0,ct:24,format:'json',uin:0},...req})});
 if(!r.ok){await r.body?.cancel();throw new QQError('QQ Music playback service is unavailable (HTTP '+r.status+').');}
 try{return JSON.parse(await boundedText(r));}catch(e){throw new QQError('QQ Music returned an invalid playback response.');}
}
export function safeStream(purl){
 if(typeof purl!=='string'||!purl||purl.startsWith('//'))return null;
 try{const u=new URL(purl,'https://dl.stream.qqmusic.qq.com/');if(u.protocol!=='https:'||u.hostname!=='dl.stream.qqmusic.qq.com'||u.username||u.password||u.port||!/\.(mp3|m4a)$/i.test(u.pathname))return null;return u.href;}catch{return null;}
}
export async function getQQAudio(text,fetcher=fetch,signal){
 const id=await resolveQQLink(text,fetcher,signal);
 const detail=await rpc({info:{module:'music.pf_song_detail_svr',method:'get_song_detail_yqq',param:{...(id.mid?{song_mid:id.mid}:{song_id:id.id}),song_type:0}}},fetcher,signal);
 const track=detail.info?.data?.track_info,mid=track?.mid||id.mid,media=track?.file?.media_mid;
 if(!track||!midPattern.test(mid||'')||!midPattern.test(media||''))throw new QQError('QQ Music song details are unavailable.',404);
 const seconds=Number(track.interval)||0;if(seconds>600)throw new QQError('Maximum song duration is 10 minutes.',413);
 // Ask QQ's playback service as a guest. Only use a stream QQ actually returns.
 const formats=['C400'+media+'.m4a','M500'+media+'.mp3'];
 const play=await rpc({play:{module:'vkey.GetVkeyServer',method:'CgiGetVkey',param:{guid:String(randomInt(1000000000,9999999999)),songmid:formats.map(()=>mid),songtype:formats.map(()=>0),uin:'0',loginflag:0,platform:'20',filename:formats}}},fetcher,signal);
 const entries=play.play?.data?.midurlinfo;
 const urls=Array.isArray(entries)&&play.play?.code===0?entries.filter(x=>x.songmid===mid).map(x=>safeStream(x.purl)).filter(Boolean):[];
 if(!urls.length)throw new QQError('QQ Music did not provide a playable guest audio stream for this track. It may require a subscription, login or a supported region. Upload an authorized audio file instead.',403);
 for(const url of urls){
  const r=await fetcher(url,{redirect:'manual',signal,headers:{Accept:'audio/*,application/octet-stream',Referer:'https://y.qq.com/'}});
  const type=r.headers.get('content-type')||'',size=Number(r.headers.get('content-length'));
  if(!r.ok||!r.body||!/^audio\/|^application\/octet-stream/i.test(type)){await r.body?.cancel();continue;}
  if(size>MAX){await r.body.cancel();throw new QQError('Audio exceeds 100 MB.',413);}
  return {response:r,mid,title:track.title||track.name||'QQ Music',artist:(track.singer||[]).map(s=>s.name).filter(Boolean).join(', '),seconds,type: url.includes('.m4a?')||url.endsWith('.m4a')?'audio/mp4':'audio/mpeg'};
 }
 throw new QQError('QQ Music audio could not be retrieved. The stream may be restricted or unavailable.',403);
}
export async function handleQQ(req,res){
 const error=(status,message)=>{if(!res.headersSent){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({error:message}));}else res.destroy();};
 if(req.method!=='POST'){res.setHeader('Allow','POST');return error(405,'POST required.');}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000),close=()=>{if(!res.writableEnded)controller.abort();};res.once('close',close);
 try{
  let data=req.body;if(typeof data==='string')data=JSON.parse(data);if(!data){let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw new QQError('Request too large.',413);chunks.push(chunk);}data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}
  if(typeof data.url!=='string'||data.url.length>2048)throw new QQError('A QQ Music song URL is required.',400);
  const a=await getQQAudio(data.url,fetch,controller.signal);res.statusCode=200;res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',a.type);res.setHeader('X-QQ-Title',encodeURIComponent(a.title));res.setHeader('X-QQ-Artist',encodeURIComponent(a.artist));res.setHeader('X-QQ-Mid',a.mid);res.setHeader('X-QQ-Duration',String(a.seconds));
  const reader=a.response.body.getReader();let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX)throw new QQError('Audio exceeds 100 MB.',413);if(!res.write(Buffer.from(value)))await new Promise((resolve,reject)=>{const onDrain=()=>{res.off('close',onClose);resolve();},onClose=()=>{res.off('drain',onDrain);reject(new Error('Connection closed'));};res.once('drain',onDrain);res.once('close',onClose);});}res.end();}finally{await reader.cancel().catch(()=>{});}
 }catch(e){error(e instanceof QQError?e.status:e instanceof SyntaxError?400:502,e instanceof QQError?e.message:e instanceof SyntaxError?'Invalid request.':'QQ Music connection failed or timed out. Please retry.');}finally{clearTimeout(timer);res.off('close',close);}
}
