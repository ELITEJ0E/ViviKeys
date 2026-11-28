import {verifyPitchEvents} from './pitchEvidence.js';
self.onmessage=({data})=>{try{self.postMessage(verifyPitchEvents(data.notes,data.samples,data.rate,data.profile));}catch(e){self.postMessage({error:e.message||'Pitch verification failed'});}};
