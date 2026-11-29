import {decodeNotes} from './noteDecode.js';
self.onmessage=({data})=>{try{self.postMessage(decodeNotes(data));}catch(e){self.postMessage({error:e.message||'Note decoding failed'});}};
