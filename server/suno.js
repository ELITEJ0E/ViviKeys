import {CLIP_ID,MAX_SUNO_BYTES,requestSunoRights,resolveSunoAudio,SunoError} from '../src/sunoAudio.js';
const json=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export function createSunoHandler(mode,{fetcher=fetch,limit=MAX_SUNO_BYTES}={}){
 return async req=>{
  const method=mode==='rights'?'POST':'GET';if(req.method!==method)return json(405,{error:method+' required.'});
  const signal=AbortSignal.any([req.signal,AbortSignal.timeout(45000)]);
  try{
   let id;
   if(mode==='rights'){if(Number(req.headers.get('content-length'))>2048)return json(413,{error:'Request too large.'});const body=await req.json();id=body?.clipId;}
   else id=new URL(req.url).searchParams.get('clipId');
   if(typeof id!=='string'||!CLIP_ID.test(id))return json(400,{error:'Invalid Suno song ID.'});
   id=id.toLowerCase();
   if(mode==='rights')return json(200,await requestSunoRights(id,fetcher,signal));
   const {bytes,mime}=await resolveSunoAudio(id,{fetcher,signal,limit});
   return new Response(bytes,{headers:{'Content-Type':mime,'Content-Length':String(bytes.length),'Cache-Control':'no-store'}});
  }catch(e){return json(e instanceof SunoError?e.status:e instanceof SyntaxError?400:502,{error:e instanceof SunoError?e.message:e instanceof SyntaxError?'Invalid request.':'Suno connection failed or timed out. Try again or upload your audio.'});}
 };
}
export function nodeSunoHandler(mode){
 const handle=createSunoHandler(mode);
 return async(req,res)=>{
  try{
   let body;if(req.method==='POST'){if(req.body!=null){body=typeof req.body==='string'?req.body:JSON.stringify(req.body);}else{const chunks=[];let n=0;for await(const chunk of req){n+=chunk.length;if(n>2048){res.statusCode=413;return res.end('Request too large');}chunks.push(chunk);}body=Buffer.concat(chunks);}if(Buffer.byteLength(body)>2048){res.statusCode=413;return res.end('Request too large');}}
   const url=new URL(req.url||'/', 'https://vivikeys.local');if(req.query?.clipId&&!url.searchParams.has('clipId'))url.searchParams.set('clipId',String(req.query.clipId));
   const c=new AbortController();res.once('close',()=>{if(!res.writableEnded)c.abort();});
   const response=await handle(new Request(url,{method:req.method,body,signal:c.signal,headers:{'Content-Type':'application/json'}}));
   res.statusCode=response.status;response.headers.forEach((v,k)=>res.setHeader(k,v));
   if(!response.body)return res.end();const reader=response.body.getReader();
   try{for(;;){const {done,value}=await reader.read();if(done)break;if(!res.write(Buffer.from(value)))await new Promise((resolve,reject)=>{const drain=()=>{res.off('close',close);resolve();},close=()=>{res.off('drain',drain);reject(Error('Connection closed'));};res.once('drain',drain);res.once('close',close);});}res.end();}finally{await reader.cancel().catch(()=>{});}
  }catch(e){if(!res.headersSent){res.statusCode=502;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:'Suno audio service unavailable.'}));}else res.destroy();}
 };
}
