// Numbered notation uses movable Do, with 6 as the relative-minor tonic.
// Timing is quantized for display only; the original MIDI events stay intact.
const MOD=(n,m)=>((n%m)+m)%m;
const PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const sharpNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const flatNames=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const sharps=[[1,''],[1,'♯'],[2,''],[2,'♯'],[3,''],[4,''],[4,'♯'],[5,''],[5,'♯'],[6,''],[6,'♯'],[7,'']];
const flats=[[1,''],[2,'♭'],[2,''],[3,'♭'],[3,''],[4,''],[5,'♭'],[5,''],[6,'♭'],[6,''],[7,'♭'],[7,'']];
export function jianpuKey(key){
 const match=String(key||'').trim().match(/^([A-G])([#b♯♭]?)[\s-]*(major|minor|maj|min|m)?$/i);
 const minor=!!match&&/^(minor|min|m)$/i.test(match[3]||'');
 const acc=match?.[2]||'',tonic=match?MOD(PC[match[1].toUpperCase()]+(['#','♯'].includes(acc)?1:['b','♭'].includes(acc)?-1:0),12):0;
 const pc=MOD(tonic+(minor?3:0),12);
 const preferFlat=['b','♭'].includes(acc)||[1,3,5,8,10].includes(pc)&&!['#','♯'].includes(acc);
 const label=(preferFlat?flatNames:sharpNames)[pc];
 // Middle-register tonic: nearest to middle C, lower for G through B.
 return {pc,base:60+pc-(pc>=7?12:0),label,minor,estimated:!!match,preferFlat};
}
export function numberedPitch(midi,key){const rel=midi-key.base,degree=MOD(rel,12),[number,accidental]=(key.preferFlat?flats:sharps)[degree];return {number,accidental,octave:Math.floor(rel/12),midi};}
const values=[16,12,8,6,4,3,2,1];
export function buildJianpu(notes,{key='',bpm=120,meter='4/4',duration=0}={}){
 bpm=Number.isFinite(bpm)&&bpm>0?bpm:120;let [beats,den]=String(meter).split('/').map(Number);
 if(!Number.isInteger(beats)||beats<1||beats>16||![2,4,8,16].includes(den)){beats=4;den=4;}
 const unit=60/bpm/4,bar=beats*16/den,tonic=jianpuKey(key);
 const q=notes.filter(n=>Number.isInteger(n.midi)&&n.midi>=21&&n.midi<=108&&Number.isFinite(n.start)&&Number.isFinite(n.end)&&n.end>n.start).map(n=>{const start=Math.max(0,Math.round(n.start/unit));return {...n,start,end:Math.max(start+1,Math.round(n.end/unit))};});
 const count=Math.max(1,Math.ceil(q.reduce((m,n)=>Math.max(m,n.end),Math.ceil(duration/unit))/bar));
 const hands=['right','left'].map(hand=>q.filter(n=>n.hand===hand).sort((a,b)=>a.start-b.start||a.midi-b.midi));
 const measures=[];for(let i=0;i<count;i++){const a=i*bar,b=a+bar;
  const rows=hands.map(notes=>{const local=notes.filter(n=>n.start<b&&n.end>a),bounds=[...new Set([a,b,...local.flatMap(n=>[Math.max(a,n.start),Math.min(b,n.end)])])].sort((a,b)=>a-b),cells=[];
   for(let k=0;k<bounds.length-1;k++){const from=bounds[k],to=bounds[k+1],active=local.filter(n=>n.start<=from&&n.end>from);let at=from;
    while(at<to){const d=values.find(v=>v<=to-at);const pitches=[...new Map(active.map(n=>[n.midi,{...numberedPitch(n.midi,tonic),tieIn:n.start<at,tieOut:n.end>at+d}])).values()].sort((a,b)=>b.midi-a.midi);
     cells.push({start:at,offset:at-a,duration:d,pitches,rest:!pitches.length,underlines:d<=1?2:d<=3?1:0,dotted:[3,6,12].includes(d),dashes:d>=8?Math.floor(d/4)-1:0});at+=d;
    }
   }return cells;
  });measures.push({number:i+1,start:a,end:b,rows});
 }
 return {measures,unit,bar,bpm,meter:beats+'/'+den,key:tonic};
}
