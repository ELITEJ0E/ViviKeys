// Exact-duration native audio track from decoded MIDI notes.
export function renderDecodedPiano(notes,duration,hand='both',rate=22050){
 const length=Math.max(1,Math.round(duration*rate)),mix=new Float32Array(length),tables=new Map(),size=2048;
 for(const n of notes){
  if(hand!=='both'&&n.hand!==hand)continue;
  if(!Number.isInteger(n.midi)||n.midi<21||n.midi>108||!Number.isFinite(n.start)||!Number.isFinite(n.end)||n.end<=n.start)continue;
  const hz=440*2**((n.midi-69)/12),step=hz*size/rate,start=Math.max(0,Math.round(n.start*rate)),hold=Math.max(1,Math.round(n.end*rate)-start),count=Math.min(length-start,hold+Math.round(.12*rate)),amp=Math.max(.01,Math.min(1,n.velocity??.5))*.28;
  let tab=tables.get(n.midi);if(!tab){tab=[new Float32Array(size),new Float32Array(size)];for(let j=0;j<size;j++){const phase=2*Math.PI*j/size;for(const [k,w]of [[1,1],[2,.40],[3,.22],[4,.10],[6,.04]])if(k*hz<rate*.45)tab[k<3?0:1][j]+=w*Math.sin(phase*k);}tables.set(n.midi,tab);}
  let phase=0,body=1,bright=1;const bodyDecay=Math.exp(-(1.25+hz/2400)/rate),brightDecay=Math.exp(-(4.7+hz/1400)/rate);
  for(let j=0;j<count;j++){const i=phase|0,frac=phase-i,next=(i+1)&(size-1),v=(tab[0][i]+(tab[0][next]-tab[0][i])*frac)*body+(tab[1][i]+(tab[1][next]-tab[1][i])*frac)*bright;const attack=Math.min(1,j/(rate*.006)),release=j<hold?1:Math.exp(-7*(j-hold)/(rate*.12));mix[start+j]+=v*amp*attack*release;phase+=step;if(phase>=size)phase-=size;body*=bodyDecay;bright*=brightDecay;}
 }
 let peak=.001;for(const v of mix)peak=Math.max(peak,Math.abs(v));const gain=Math.min(3,.91/peak),buffer=new ArrayBuffer(44+length*2),d=new DataView(buffer);const str=(i,s)=>{for(let j=0;j<s.length;j++)d.setUint8(i+j,s.charCodeAt(j));};
 str(0,'RIFF');d.setUint32(4,buffer.byteLength-8,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,rate,true);d.setUint32(28,rate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,length*2,true);
 for(let i=0;i<length;i++)d.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,mix[i]*gain))*32767),true);return buffer;
}