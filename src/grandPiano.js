// Recorded Salamander Grand Piano V3. See /piano-credits.txt.
export const GRAND_RATE=24000;
export const ROOTS=Array.from({length:30},(_,i)=>21+i*3);
export function sampleFor(note){const v=Math.max(0,Math.min(1,Number.isFinite(note.velocity)?note.velocity:.55));const layer=v<.35?5:v<.72?10:14,root=Math.max(21,Math.min(108,21+Math.round((note.midi-21)/3)*3));return {layer,root,key:layer+':'+root,velocity:v};}
export function neededSamples(notes,hand='both'){const map=new Map();for(const n of notes){if((hand!=='both'&&n.hand!==hand)||!Number.isInteger(n.midi)||n.midi<21||n.midi>108||!Number.isFinite(n.start)||!Number.isFinite(n.end)||n.end<=n.start)continue;const s=sampleFor(n);map.set(s.key,s);}return [...map.values()];}
export function mixGrandPiano(notes,duration,hand,samples,rate=GRAND_RATE,room=.18){
 if(!Number.isFinite(duration)||duration<=0||duration>900)throw Error('Invalid piano duration');
 const length=Math.max(1,Math.round(duration*rate)),mix=new Float32Array(length*2);
 for(const n of notes){if((hand!=='both'&&n.hand!==hand)||!Number.isInteger(n.midi)||n.midi<21||n.midi>108||!Number.isFinite(n.start)||!Number.isFinite(n.end)||n.start<0||n.end<=n.start)continue;
  const s=sampleFor(n),sample=samples[s.key];if(!sample)throw Error('Missing acoustic sample '+s.key);
  const l=sample.left,r=sample.right||l,step=2**((n.midi-s.root)/12),start=Math.round(n.start*rate),hold=Math.max(1,Math.round(n.end*rate)-start),release=Math.round((n.midi<48?.48:.32)*rate),count=Math.min(length-start,hold+release,Math.floor((l.length-1)/step)),gain=.32*(.45+.55*s.velocity);
  for(let j=0;j<count;j++){const x=j*step,k=x|0,q=x-k,env=j<hold?1:Math.exp(-6*(j-hold)/release),a=Math.min(1,(j+1)/(rate*.002))*env*gain,i=(start+j)*2;mix[i]+=(l[k]+(l[k+1]-l[k])*q)*a;mix[i+1]+=(r[k]+(r[k+1]-r[k])*q)*a;}
 }
 // Short cross-channel room reflections, mixed backwards to use only dry audio.
 const taps=[[.023,.42],[.041,.33],[.071,.24],[.113,.16],[.181,.10],[.263,.07]].map(([t,g])=>[Math.round(t*rate),g*room]);
 if(room>0)for(let i=length-1;i>=0;i--){let l=0,r=0;for(const [d,g] of taps)if(i>=d){const p=(i-d)*2;l+=mix[p+1]*g;r+=mix[p]*g;}mix[i*2]+=l;mix[i*2+1]+=r;}
 let peak=.001;for(const v of mix)peak=Math.max(peak,Math.abs(v));const gain=Math.min(3,.93/peak),buffer=new ArrayBuffer(44+length*4),d=new DataView(buffer),str=(i,s)=>{for(let j=0;j<s.length;j++)d.setUint8(i+j,s.charCodeAt(j));};
 str(0,'RIFF');d.setUint32(4,buffer.byteLength-8,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,length*4,true);
 for(let i=0;i<mix.length;i++)d.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,mix[i]*gain))*32767),true);
 return buffer;
}
