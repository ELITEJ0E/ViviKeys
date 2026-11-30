// Retry the identical model on CPU when WebGL cannot compile or execute it.
// Do not hide audio/model format failures or retry an aborted inference.
export function isGpuFailure(error){
 const message=[error?.message,error?.cause?.message,String(error||'')].filter(Boolean).join(' ');
 return /fragment shader|vertex shader|shader compil|webgl|gl context|context lost|gl_invalid|texture size|maximum texture|gpu memory|gpu.*(?:failed|error|unsupported)|out of memory/i.test(message);
}
export async function inferWithFallback({getBackend,evaluate,switchToCpu,signal,onFallback=()=>{}}){
 const abort=()=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
 abort();
 try{return await evaluate();}catch(error){
  abort();if(getBackend()==='cpu'||!isGpuFailure(error))throw error;
  onFallback();await switchToCpu();abort();
  return await evaluate();
 }
}
