import {keys} from './music.js';
import {keyboardRange} from './transcription.js';
export const SPEEDS=[.25,.5,.75,1];
export const MAX_EXPORT_SECONDS=900;
export function videoPlan(song,options){
 const {speed,fps,resolution,orientation,hand,source,start,end}=options;
 if(!SPEEDS.includes(speed)||![30,60].includes(fps)||![720,1080].includes(resolution)||!['landscape','portrait'].includes(orientation)||!['both','left','right'].includes(hand)||!['piano','original','silent'].includes(source))throw Error('Invalid video export options.');
 if(source==='original'&&(speed!==1||hand!=='both'))throw Error('Use decoded piano for slowed exports or individual hands.');
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>song.duration+.001||end<=start)throw Error('Choose a valid start and end time.');
 const duration=(end-start)/speed;if(duration>MAX_EXPORT_SECONDS)throw Error('Export up to 15 minutes of video at a time. Select a shorter section.');
 const frames=Math.ceil(duration*fps),width=orientation==='portrait'?resolution:Math.round(resolution*16/9),height=orientation==='portrait'?Math.round(resolution*16/9):resolution;
 const notes=song.notes.filter(n=>(hand==='both'||n.hand===hand)&&n.end>start&&n.start<end);
 if(!notes.length)throw Error('There are no detected notes in the selected section or hand.');
 const scaled=notes.map(n=>({...n,start:Math.max(0,n.start-start)/speed,end:(Math.min(end,n.end)-start)/speed}));
 const domain=options.keyboard==='full'?[21,108]:keyboardRange(notes,true);
 let railWidth=width,left=0,all=keys(...domain,width);
 if(options.keyboard==='current'&&options.snapshot){railWidth=width*Math.max(1,Math.min(52/7,options.snapshot.ratio));left=Math.max(0,Math.min(railWidth-width,options.snapshot.offset*railWidth));all=keys(21,108,railWidth);}
 return {width,height,duration,frames,videoDuration:frames/fps,notes:scaled,all,railWidth,left,domain,speed,fps,bpm:(song.harmony?.estimatedBpm||120)*speed};
}
