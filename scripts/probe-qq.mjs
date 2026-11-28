// One requested live availability check; does not save or log audio or signed stream URLs.
import {resolveQQLink,getQQAudio} from '../server/qqMusic.js';
const url='https://c6.y.qq.com/base/fcgi-bin/u?__=KUqvOz0IqGdc';
try{const id=await resolveQQLink(url,fetch,AbortSignal.timeout(15000));console.log('Share link resolved:',JSON.stringify(id));}catch(e){console.log('Live share link unavailable:',e.message);process.exit(0);}
try{const a=await getQQAudio(url,fetch,AbortSignal.timeout(25000));console.log('Live QQ playback available:',JSON.stringify({title:a.title,artist:a.artist,seconds:a.seconds}));await a.response.body.cancel();}catch(e){console.log('Live QQ playback unavailable:',e.message);}
