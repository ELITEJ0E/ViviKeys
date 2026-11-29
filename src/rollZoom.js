// Zoom is expressed as the width of the whole keyboard relative to the viewport.
// Keep the same fractional keyboard coordinate beneath the gesture midpoint.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function zoomGeometry(width,railWidth,left,factor,anchor,minKeys=7,totalKeys=52,nextAnchor=anchor){
 const old=Math.max(width,railWidth),max=Math.max(width,width*totalKeys/minKeys);
 const next=clamp(old*factor,width,max),a=clamp(anchor,0,width),b=clamp(nextAnchor,0,width);
 return {railWidth:next,left:clamp((left+a)/old*next-b,0,next-width)};
}
