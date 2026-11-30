// Adapted from JOE-dizi and JOE-Music: only use playback rights issued
// by Suno, or ordinary public audio. No user sessions or private credentials.
export const MAX_SUNO_BYTES=80*1024*1024;
export const CLIP_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const RIGHTS_URL='https://studio-api-prod.suno.com/api/mango/rights';
export const modernMedia=id=>'https://d2lwuy8qc234o3.cloudfront.net/1/clip/'+id+'.m4a';
export const legacyMedia=id=>['https://cdn1.suno.ai/'+id+'.mp3','https://cdn2.suno.ai/'+id+'.mp3'];
export class SunoError extends Error{constructor(message,status=502){super(message);this.status=status;}}
const abort=signal=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
export function detectAudioMime(bytes){
 if(bytes.length<12)return null;const ascii=(a,b)=>String.fromCharCode(...bytes.subarray(a,a+b));
 if(ascii(4,4)==='ftyp')return 'audio/mp4';
 if(ascii(0,3)==='ID3'||bytes[0]===255&&(bytes[1]&224)===224)return 'audio/mpeg';
 if(ascii(0,4)==='RIFF'&&ascii(8,4)==='WAVE')return 'audio/wav';
 if(ascii(0,4)==='OggS')return 'audio/ogg';
 if(bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3)return 'audio/webm';
 return null;
}
export async function readBounded(response,limit=MAX_SUNO_BYTES){
 if(Number(response.headers.get('content-length'))>limit){await response.body?.cancel();throw new SunoError('Suno audio exceeds the supported size.',413);}
 const reader=response.body?.getReader();if(!reader)throw new SunoError('Empty Suno response.');
 let size=0;const chunks=[];try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw new SunoError('Suno audio exceeds the supported size.',413);chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}
export function validRights(data){return !!data&&['key','iv','glt'].every(k=>typeof data[k]==='string'&&data[k].length>0&&data[k].length<16384);}
export async function requestSunoRights(id,fetcher=fetch,signal,endpoint=RIGHTS_URL){
 if(!CLIP_ID.test(id))throw new SunoError('Invalid Suno song ID.',400);
 const r=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(endpoint===RIGHTS_URL?{content_params:{content_id:id,content_type:'clip'}}:{clipId:id}),signal,credentials:'omit',redirect:'error'});
 if(!r.ok){await r.body?.cancel();throw new SunoError(r.status===401||r.status===403?'Suno has not granted playback rights for this song.':'Suno playback rights service is unavailable.',r.status===401||r.status===403?403:502);}
 let rights;try{rights=JSON.parse(new TextDecoder().decode(await readBounded(r,64*1024)));}catch(e){throw new SunoError('Invalid Suno playback rights response.');}
 if(!validRights(rights))throw new SunoError('Suno did not return usable playback rights.',403);
 return {key:rights.key,iv:rights.iv,glt:rights.glt};
}
export async function decodeGrantedMedia(id,bytes,rights){
 if(!CLIP_ID.test(id)||!validRights(rights))throw new SunoError('Suno playback rights are required.',403);
 const subtle=globalThis.crypto.subtle,enc=new TextEncoder(),hash=await subtle.digest('SHA-256',enc.encode(rights.glt)),userKey=await subtle.importKey('raw',hash,'AES-GCM',false,['decrypt']);
 const unwrap=async str=>{const wrapped=Uint8Array.from(atob(str),c=>c.charCodeAt(0));if(wrapped.length<29)throw new SunoError('Invalid playback rights token.');return subtle.decrypt({name:'AES-GCM',iv:wrapped.slice(0,12),additionalData:enc.encode(id)},userKey,wrapped.slice(12));};
 const key=await subtle.importKey('raw',await unwrap(rights.key),'AES-CTR',false,['decrypt']),iv=new Uint8Array(await unwrap(rights.iv));
 if(iv.length!==16)throw new SunoError('Invalid playback rights token.');
 return new Uint8Array(await subtle.decrypt({name:'AES-CTR',counter:iv,length:128},key,bytes));
}
export async function resolveSunoAudio(id,{fetcher=fetch,signal,rightsEndpoint=RIGHTS_URL,limit=MAX_SUNO_BYTES}={}){
 if(!CLIP_ID.test(id))throw new SunoError('Invalid Suno song ID.',400);
 let last=null;
 // Public legacy recordings can be retrieved without rights negotiation.
 for(const url of legacyMedia(id)){abort(signal);try{const r=await fetcher(url,{signal,credentials:'omit',redirect:'error'});if(!r.ok){await r.body?.cancel();continue;}const bytes=await readBounded(r,limit),mime=detectAudioMime(bytes);if(mime)return {bytes,mime};}catch(e){abort(signal);if(e.status===413)throw e;last=e;}}
 abort(signal);
 const rights=await requestSunoRights(id,fetcher,signal,rightsEndpoint);
 const r=await fetcher(modernMedia(id),{signal,credentials:'omit',redirect:'error'});
 if(!r.ok){await r.body?.cancel();throw new SunoError('Suno media is unavailable for this song.',r.status===401||r.status===403?403:502);}
 let bytes=await readBounded(r,limit);abort(signal);
 if(!detectAudioMime(bytes)){try{bytes=await decodeGrantedMedia(id,bytes,rights);}catch(e){throw new SunoError('Suno could not decode the granted audio stream.');}}
 const mime=detectAudioMime(bytes);if(!mime)throw new SunoError('Suno returned an unsupported audio format.');
 return {bytes,mime};
}
export async function importSuno(id,signal,progress=()=>{},fetcher=fetch){
 progress('Retrieving Suno audio',2);
 // Browser path avoids serverless audio payload limits. Rights are requested
 // through our same-origin endpoint only when the legacy public stream fails.
 try{const result=await resolveSunoAudio(id,{fetcher,signal,rightsEndpoint:'/api/suno-rights'});return new Blob([result.bytes],{type:result.mime});}
 catch(e){abort(signal);if(e.status===403||e.status===413)throw e;}
 progress('Connecting to Suno audio service',4);
 const r=await fetcher('/api/suno-audio?clipId='+encodeURIComponent(id),{signal,credentials:'same-origin'});
 if(!r.ok){let msg='Suno audio service is unavailable (HTTP '+r.status+').';try{msg=(await r.json()).error||msg;}catch{}throw new SunoError(msg,r.status);}
 const bytes=await readBounded(r),mime=detectAudioMime(bytes);if(!mime)throw new SunoError('Suno did not return playable audio. Check the deployment API routes.');
 return new Blob([bytes],{type:mime});
}
