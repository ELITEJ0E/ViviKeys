// Parse a single HTTPS link, including QQ Music's copied share caption.
export function musicLink(text){
 const input=String(text||'').trim();
 const match=input.match(/https:\/\/[^\s<>"'《》【】（）]+/i);
 if(!match)throw Error('Paste a song link or a QQ Music share message.');
 const url=new URL(match[0].replace(/[，。！？、；,.)]+$/u,''));
 if(url.protocol!=='https:'||url.username||url.password||url.port)throw Error('Enter a public HTTPS music URL.');
 return url.href;
}
export function isQQMusic(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='y.qq.com'||u.hostname.endsWith('.y.qq.com'));}catch{return false;}}
