import {getQQAudio,QQError} from '../../server/qqMusic.js';
// Netlify uses Fetch Request/Response rather than Vercel's Node handler.
// Keep a margin below the platform's streamed response size limit.
const MAX=19*1024*1024;
const json=(status,error,extra={})=>Response.json({error},{status,headers:{'Cache-Control':'no-store',...extra}});
export function createQQHandler(fetcher=fetch){
 return async function handler(req){
  if(req.method!=='POST')return json(405,'POST required.',{Allow:'POST'});
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
  const abort=()=>controller.abort();req.signal?.addEventListener('abort',abort,{once:true});
  if(req.signal?.aborted)abort();
  const cleanup=()=>{clearTimeout(timeout);req.signal?.removeEventListener('abort',abort);};
  try{
   if(Number(req.headers.get('content-length'))>4096)throw new QQError('Request too large.',413);
   const reader=req.body?.getReader();if(!reader)throw new QQError('A QQ Music song URL is required.',400);
   let size=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096)throw new QQError('Request too large.',413);parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
   const data=JSON.parse(Buffer.concat(parts).toString('utf8'));
   if(typeof data?.url!=='string'||data.url.length>2048)throw new QQError('A QQ Music song URL is required.',400);
   const a=await getQQAudio(data.url,fetcher,controller.signal);
   if(Number(a.response.headers.get('content-length'))>MAX){await a.response.body.cancel();throw new QQError('This recording exceeds the Netlify audio response limit. Upload an authorized audio file instead.',413);}
   // Read within a strict bound before sending headers, so a size/timeout
   // failure is a JSON error rather than a misleading truncated audio file.
   const upstream=a.response.body.getReader();let total=0,chunks=[];
   try{while(true){const {done,value}=await upstream.read();if(done)break;total+=value.byteLength;if(total>MAX)throw new QQError('This recording exceeds the Netlify audio response limit. Upload an authorized audio file instead.',413);chunks.push(value);}}
   finally{await upstream.cancel().catch(()=>{});}
   if(!total)throw new QQError('QQ Music returned an empty recording.',502);
   const stream=new ReadableStream({pull(c){if(chunks.length)c.enqueue(chunks.shift());else c.close();},cancel(){chunks=[];}});
   return new Response(stream,{status:200,headers:{'Cache-Control':'no-store','Content-Type':a.type,'Content-Length':String(total),'X-QQ-Title':encodeURIComponent(a.title),'X-QQ-Artist':encodeURIComponent(a.artist),'X-QQ-Mid':a.mid,'X-QQ-Duration':String(a.seconds)}});
  }catch(e){return json(e instanceof QQError?e.status:e instanceof SyntaxError?400:502,e instanceof QQError?e.message:e instanceof SyntaxError?'Invalid request.':'QQ Music connection failed or timed out. Please retry.');}
  finally{cleanup();}
 };
}
export default createQQHandler();
