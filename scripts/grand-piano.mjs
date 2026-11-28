import {readdir,copyFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const roots=Array.from({length:30},(_,i)=>21+i*3),pcs=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
for(const layer of [5,10,14]){
 const from='node_modules/@audio-samples/piano-mp3-velocity'+layer+'/audio',to='public/grand-piano/v'+layer;
 await mkdir(to,{recursive:true});const files=await readdir(from);
 for(const midi of roots){const note=pcs[midi%12]+(Math.floor(midi/12)-1),file=files.find(n=>n.toLowerCase()===(note+'v'+layer+'.mp3').toLowerCase());if(!file)throw Error('Missing grand piano sample '+note+' layer '+layer);await copyFile(join(from,file),join(to,midi+'.mp3'));}
}
console.log('Grand piano: 90 licensed stereo recording assets prepared');
