import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function walk(d){let out=[];for(const e of await readdir(d,{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())out.push(...await walk(p));else if(!p.endsWith('/sw.js')&&!p.endsWith('.map'))out.push('/'+p.slice(5));}return out;}
const files=(await walk('dist')).sort(),hash=createHash('sha256');for(const p of files)hash.update(await readFile('dist'+p));
const version=hash.digest('hex').slice(0,16),html=await readFile('dist/index.html','utf8');
// Vite emits the entry script, static dependency preloads and stylesheet
// links in index.html. Only those plus the tiny PWA shell are pre-cached.
const entryAssets=[...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m=>m[1]);
const shell=[...new Set(['/index.html','/icon.svg','/maskable.svg','/manifest.webmanifest',...entryAssets])].filter(p=>files.includes(p));
if(!entryAssets.length)throw Error('No production entry assets found');
const script=await readFile('public/sw.js','utf8');
await writeFile('dist/sw.js',script.replace('/*BUILD*/null',JSON.stringify({version,shell,files})));
console.log('PWA startup cache: '+shell.length+' files; '+(files.length-shell.length)+' files deferred until requested.');
