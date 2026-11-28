import {verifyPitchEvents,recoverPitchEvents} from './pitchEvidence.js';
self.onmessage=({data})=>{try{const verified=verifyPitchEvents(data.notes,data.samples,data.rate,data.profile);self.postMessage(recoverPitchEvents(verified,data.candidates,data.samples,data.rate,data.profile));}catch(e){self.postMessage({error:e.message||'Pitch verification failed'});}};
