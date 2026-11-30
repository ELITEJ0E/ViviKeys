// Original algorithmic stereo chamber. No external impulse samples, discrete
// echo taps, new notes, oscillator retriggers, or random per-render behavior.
export const ROOM_MIX=.24;
export function applyPianoRoom(mix,rate,amount=ROOM_MIX){
 if(!amount||!mix.length)return mix;
 amount=Math.max(0,Math.min(.5,amount));
 const line=(ms)=>({buf:new Float32Array(Math.max(2,Math.round(rate*ms/1000))),i:0});
 function allpass(s,x,g){const z=s.buf[s.i],y=z-g*x;s.buf[s.i]=x+g*y;if(++s.i===s.buf.length)s.i=0;return y;}
 const inL=[line(3.7),line(6.1),line(9.7)],inR=[line(4.3),line(7.3),line(11.3)];
 const delays=[29.7,37.1,43.7,53.3],bank=delays.map(line),feedback=delays.map(ms=>10**(-3*ms/1000/1.85));
 const outL=[line(5.3),line(12.7)],outR=[line(6.7),line(14.9)],damp=new Float64Array(4);
 // Damp very high frequencies and remove low-frequency buildup. A late,
 // diffuse field is quieter than the direct recorded hammer and string.
 const lp=1-Math.exp(-2*Math.PI*2800/rate),hp=1-Math.exp(-2*Math.PI*75/rate);
 let lowL=0,lowR=0;
 const length=mix.length/2,fade=Math.min(Math.round(rate*.09),Math.floor(length/2));
 for(let i=0;i<length;i++){
  const k=i*2,l=mix[k],r=mix[k+1];
  lowL+=hp*(l-lowL);lowR+=hp*(r-lowR);
  let x=l-lowL,y=r-lowR;
  x=allpass(inL[2],allpass(inL[1],allpass(inL[0],x,.65),.62),.55);
  y=allpass(inR[2],allpass(inR[1],allpass(inR[0],y,.65),.62),.55);
  for(let j=0;j<4;j++){const q=bank[j].buf[bank[j].i];damp[j]+=lp*(q-damp[j]);}
  const a=damp[0],b=damp[1],c=damp[2],d=damp[3];
  const u=(a+b+c+d)*.5,v=(a-b+c-d)*.5,w=(a+b-c-d)*.5,z=(a-b-c+d)*.5;
  const h0=bank[0],h1=bank[1],h2=bank[2],h3=bank[3];
  h0.buf[h0.i]=x*.5+feedback[0]*u;h1.buf[h1.i]=y*.5+feedback[1]*v;h2.buf[h2.i]=(x+y)*.25+feedback[2]*w;h3.buf[h3.i]=(x-y)*.25+feedback[3]*z;
  for(let j=0;j<4;j++){const q=bank[j];if(++q.i===q.buf.length)q.i=0;}
  const wetL=allpass(outL[1],allpass(outL[0],(a+b-c+d)*.5,.58),.52);
  const wetR=allpass(outR[1],allpass(outR[0],(a-b+c+d)*.5,.58),.52);
  // Keep the original onset, stereo image and exact duration; fade only
  // the room return at the end, where the audio timeline must stop.
  const tail=Math.min(1,(length-1-i)/Math.max(1,fade));
  mix[k]=l+wetL*amount*tail;mix[k+1]=r+wetR*amount*tail;
 }
 return mix;
}
