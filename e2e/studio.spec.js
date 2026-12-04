import{test,expect}from'@playwright/test';test('responsive production shell, library, settings and PWA',async({page})=>{await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.locator('html')).toHaveAttribute('data-theme','light');await expect(page.getByRole('heading',{name:'Your music, decoded.'})).toBeVisible();await expect(page.locator('canvas')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.locator('.bottom').getByRole('button',{name:'Library'}).click();await expect(page.getByRole('heading',{name:'Song Library'})).toBeVisible();await page.locator('.bottom').getByRole('button',{name:'Settings'}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('combobox',{name:'Appearance'}).click();await page.getByRole('option',{name:'Dark',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await page.getByRole('button',{name:'Close settings'}).click();await page.locator('.bottom').getByRole('button',{name:'Studio'}).click();await expect(page.locator('canvas')).toBeVisible();await page.getByRole('combobox',{name:'Keyboard range'}).click();await page.getByRole('option',{name:'Focus range'}).click();await expect(page.getByRole('combobox',{name:'Keyboard range'})).toContainText('Focus range');await page.getByRole('combobox',{name:'Playback speed'}).click();await page.keyboard.press('Escape');await expect(page.getByRole('listbox')).toHaveCount(0);await page.evaluate(()=>navigator.serviceWorker.ready);await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBeTruthy();});test('real synthesized WAV runs transcription and saves library',async({page})=>{await page.goto('/');const rate=22050,len=rate*4,b=Buffer.alloc(44+len*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*2,40);for(let i=0;i<len;i++){const t=i/rate,j=Math.floor(t),f=[261.63,329.63,392,523.25][j],amp=Math.exp(-2*(t-j))*Math.min(1,(t-j)*100);b.writeInt16LE(Math.round(13000*amp*(Math.sin(2*Math.PI*f*t)+.2*Math.sin(4*Math.PI*f*t))),44+i*2);}await page.getByLabel('Upload audio').setInputFiles({name:'Test piano.wav',mimeType:'audio/wav',buffer:b});await expect(page.getByRole('heading',{name:'Test piano'})).toBeVisible({timeout:150000});await expect(page.getByRole('button',{name:'Play',exact:true})).toBeEnabled();await page.getByRole('button',{name:'More playback options'}).click();await expect(page.getByRole('dialog').getByLabel('Export transcription')).toBeEnabled();await page.getByRole('button',{name:'Close playback options'}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await page.locator('.desktop').getByRole('button',{name:'Notes',exact:true}).click();await expect(page.locator('tbody tr').first()).toBeVisible();const detected=await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return await new Promise((resolve,reject)=>{const r=db.transaction('songs').objectStore('songs').getAll();r.onsuccess=()=>{db.close();resolve(r.result.find(s=>s.title==='Test piano')?.notes||[]);};r.onerror=()=>reject(r.error);});});const expected=[60,64,67,72];const hits=expected.filter((m,i)=>detected.some(n=>n.midi===m&&Math.abs(n.start-i)<=.25));const matched=detected.filter(n=>expected.some((m,i)=>m===n.midi&&Math.abs(n.start-i)<=.25));console.log('Pitch benchmark: '+JSON.stringify({expected,detected:detected.map(n=>({midi:n.midi,start:n.start,end:n.end})),matchedExpected:hits.length,matchedDetections:matched.length,totalDetections:detected.length}));expect(hits.length).toBeGreaterThanOrEqual(3);await expect(page.getByRole('button',{name:'Re-analyze',exact:true})).toBeEnabled();await page.locator('.topactions').getByRole('button',{name:'Library'}).click();await expect(page.getByRole('dialog',{name:'Song Library'}).getByText('Test piano',{exact:true})).toBeVisible();await page.reload();await page.locator('.topactions').getByRole('button',{name:'Library'}).click();await expect(page.getByRole('dialog',{name:'Song Library'}).getByText('Test piano',{exact:true})).toBeVisible();});
test('modern mobile dropdowns and modal keyboard behavior',async({page})=>{await page.setViewportSize({width:320,height:720});await page.goto('/');await expect(page.getByRole('combobox',{name:'Practice hand'})).toBeDisabled();await page.getByRole('combobox',{name:'Keyboard range'}).click();await expect(page.getByRole('option',{name:'Auto range'})).toBeVisible();await page.keyboard.press('Escape');await page.locator('.bottom').getByRole('button',{name:'Settings'}).click();await expect(page.getByRole('dialog',{name:'Settings'})).toBeVisible();const toggle=page.getByRole('switch',{name:'Note labels'});await expect(toggle).toBeChecked();await toggle.click();await expect(toggle).not.toBeChecked();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();});

test('mobile sheet back button, touch drag and history cleanup',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();await page.goto('/');
 await page.locator('.bottom').getByRole('button',{name:'Library'}).click();
 const open=()=>page.locator('.bottom').getByRole('button',{name:'Settings'}).tap();
 const dialog=page.getByRole('dialog',{name:'Settings'});
 const marker=()=>page.evaluate(()=>!!history.state?.__vivikeysModal);
 const url=page.url();
 await open();await expect(dialog).toBeVisible();await expect.poll(marker).toBeTruthy();
 await page.goBack();await expect(dialog).toHaveCount(0);await expect(page.getByRole('heading',{name:'Song Library'})).toBeVisible();expect(page.url()).toBe(url);await expect.poll(marker).toBeFalsy();
 await open();await expect(dialog).toBeVisible();await page.getByRole('button',{name:'Close settings'}).tap();await expect(dialog).toHaveCount(0);await expect.poll(marker).toBeFalsy();
 const cdp=await context.newCDPSession(page);
 async function swipe(dy){const h=page.getByTestId('sheet-drag-handle');await expect(h).toBeVisible();const b=await h.boundingBox();if(!b)throw Error('Missing drag handle');const x=b.x+b.width/2,y=b.y+b.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+dy*i/5}]});await page.waitForTimeout(35);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 await open();await expect(dialog).toBeVisible();await page.waitForTimeout(250);
 await swipe(24);await expect(dialog).toBeVisible();await expect.poll(()=>dialog.evaluate(el=>getComputedStyle(el).getPropertyValue('--vk-sheet-offset'))).toBe('0px');
 await swipe(160);await expect(dialog).toHaveCount(0);await expect.poll(marker).toBeFalsy();await expect(page.getByRole('heading',{name:'Song Library'})).toBeVisible();
 await open();await expect(dialog).toBeVisible();await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect.poll(marker).toBeFalsy();
 await context.close();
});

test('compact sheet follows playback, allows paused browsing, and zooms',async({page})=>{
 await page.setViewportSize({width:1366,height:768});await page.goto('/');await expect(page).toHaveTitle('ViviKeys');
 // Seed a long deterministic transcription to exercise real OSMD rendering
 // without conflating scroll behavior with the model's estimated pitches.
 await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onupgradeneeded=()=>r.result.createObjectStore('songs',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const rate=8000,duration=120,b=new ArrayBuffer(44+rate*duration*2),v=new DataView(b);const str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,b.byteLength-44,true);const notes=Array.from({length:480},(_,i)=>({midi:48+i%25,start:i*.25,end:i*.25+.2,velocity:.7,hand:i%25<12?'left':'right'}));await new Promise((resolve,reject)=>{const tx=db.transaction('songs','readwrite');tx.objectStore('songs').put({id:'score-test',title:'Long score',blob:new Blob([b],{type:'audio/wav'}),created:Date.now(),duration,notes,harmony:{estimatedBpm:120,key:'C major',timeSignature:'4/4'},version:1,favorite:false});tx.oncomplete=resolve;tx.onerror=reject;});db.close();});
 await page.reload();await page.locator('.topactions').getByRole('button',{name:'Library'}).click();await page.locator('.songopen').filter({hasText:'Long score'}).click();await page.locator('.desktop').getByRole('button',{name:'Sheet Music'}).click();
 const viewport=page.locator('.score-viewport:visible'),cursor=page.locator('[data-score-cursor]');await expect(cursor).toBeVisible({timeout:30000});await expect(page.getByRole('button',{name:'Zoom in'})).toBeEnabled();await expect.poll(()=>viewport.evaluate(el=>el.scrollHeight>el.clientHeight)).toBeTruthy();
 const vb=await viewport.boundingBox(),tb=await page.locator('.transport').boundingBox();expect(vb.y+vb.height).toBeLessThanOrEqual(tb.y+1);
 await page.locator('audio').evaluate(el=>{el.currentTime=100;});await expect.poll(async()=>Number(await cursor.getAttribute('data-score-time'))).toBeGreaterThan(99);await expect.poll(async()=>Number(await cursor.getAttribute('data-score-time'))).toBeLessThanOrEqual(100.1);
 await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>viewport.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);await page.getByRole('button',{name:'Pause',exact:true}).click();
 await viewport.evaluate(el=>el.scrollTop=0);await page.waitForTimeout(500);expect(await viewport.evaluate(el=>el.scrollTop)).toBe(0);
 await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>viewport.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);await page.getByRole('button',{name:'Pause',exact:true}).click();
 await page.getByRole('button',{name:'Zoom in'}).click();await expect(page.getByRole('button',{name:'Fit score'})).toContainText('78%');await page.getByRole('button',{name:'Fit score'}).click();await expect(page.getByRole('button',{name:'Fit score'})).toContainText('68%');
 await page.locator('audio').evaluate(el=>{el.currentTime=2;});await expect.poll(async()=>Number(await cursor.getAttribute('data-score-time'))).toBeLessThan(2.1);
 await page.locator('.desktop').getByRole('button',{name:'Jianpu',exact:true}).click();
 const jp=page.locator('.jp-viewport');await expect(jp).toBeVisible();await expect(page.getByText('1 = C',{exact:true})).toBeVisible();await expect(page.locator('.jp-measure')).toHaveCount(60);
 await page.getByRole('button',{name:'Show note names'}).click();await expect(page.locator('.jp-note-name').first()).toBeVisible();
 await page.getByRole('combobox',{name:'Numbered notation hands'}).click();await page.getByRole('option',{name:'Right hand',exact:true}).click();await expect(page.locator('.jp-row.jp-left')).toHaveCount(0);
 await page.locator('audio').evaluate(el=>{el.currentTime=100;});await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>jp.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);await expect(page.locator('[data-jp-active=true]').first()).toBeVisible();await page.getByRole('button',{name:'Pause',exact:true}).click();await jp.evaluate(el=>el.scrollTop=0);await page.waitForTimeout(400);expect(await jp.evaluate(el=>el.scrollTop)).toBe(0);
 // Cached notation must preserve the DOM, settings and render count across switches.
 await page.locator('.desktop').getByRole('button',{name:'Sheet Music'}).click();await expect(cursor).toBeVisible();await expect(page.getByRole('button',{name:'Fit score'})).toContainText('68%');
 await page.waitForTimeout(180);const count=await page.locator('.score-host').getAttribute('data-render-count');
 await page.locator('.score-host').evaluate(el=>el.dataset.cacheProbe='retained');
 await page.locator('.desktop').getByRole('button',{name:'Piano Roll'}).click();await expect(page.locator('canvas')).toBeVisible();
 await page.locator('.desktop').getByRole('button',{name:'Jianpu'}).click();await expect(jp).toBeVisible();await expect(page.getByRole('button',{name:'Show note names'})).toHaveAttribute('aria-pressed','true');
 await page.locator('.desktop').getByRole('button',{name:'Sheet Music'}).click();await expect(cursor).toBeVisible();await expect(page.locator('.score-host')).toHaveAttribute('data-cache-probe','retained');await expect(page.locator('.score-host')).toHaveAttribute('data-render-count',count);
 await page.setViewportSize({width:390,height:844});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('typed score import renders playable WAV and restores saved session',async({page})=>{await page.goto('/');await page.getByRole('button',{name:'Import score',exact:true}).click();await page.getByRole('button',{name:'Jianpu text'}).click();await page.getByLabel('Score title').fill('Practice melody');await page.getByLabel('Right hand notation').fill('1 2 3 5');await page.getByLabel('Left hand notation').fill('1, - 5, -');await page.getByRole('button',{name:'Read score'}).click();await expect(page.getByText('Review transcription')).toBeVisible();await page.getByRole('button',{name:'Generate piano'}).click();await expect(page.getByRole('heading',{name:'Practice melody'})).toBeVisible({timeout:30000});const wave=await page.locator('audio').evaluate(async el=>{const v=new DataView(await (await fetch(el.src)).arrayBuffer());return {channels:v.getUint16(22,true),rate:v.getUint32(24,true),nonSilent:new Int16Array(v.buffer,44).some(x=>x!==0)}});expect(wave).toEqual({channels:2,rate:24000,nonSilent:true});await expect(page.getByRole('button',{name:'Play',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>page.locator('audio').evaluate(a=>a.currentTime)).toBeGreaterThan(0);await page.getByRole('button',{name:'Pause',exact:true}).click();await page.reload();await expect(page.getByRole('heading',{name:'Practice melody'})).toBeVisible();await page.locator('.topactions').getByRole('button',{name:'Library'}).click();await expect(page.getByRole('dialog',{name:'Song Library'}).getByText('Practice melody',{exact:true})).toBeVisible();});
test('MusicXML score import and image recognition review',async({page})=>{await page.goto('/');await page.getByRole('button',{name:'Import score',exact:true}).click();await page.getByRole('button',{name:'MusicXML',exact:true}).click();const xml='<score-partwise version="3.1"><work><work-title>XML melody</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration></note></measure></part></score-partwise>';await page.getByLabel('Choose score file').setInputFiles({name:'score.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)});await page.getByRole('button',{name:'Read score'}).click();await expect(page.getByLabel('midi 1')).toHaveValue('60');await page.getByRole('button',{name:'Generate piano'}).click();await expect(page.getByRole('heading',{name:'XML melody'})).toBeVisible({timeout:30000});await page.getByRole('button',{name:'Import score',exact:true}).click();await page.route('https://generativelanguage.googleapis.com/**',route=>route.fulfill({json:{candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({title:'Image review',key:'C Major',bpm:120,meter:'4/4',durationBeats:1,notes:[{midi:60,startBeat:0,durationBeats:1,hand:'right'}],warnings:['Review the image']})}]}}]}}));await page.getByLabel('Choose score file').setInputFiles({name:'score.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l8sAAAAASUVORK5CYII=','base64')});await page.getByLabel('Gemini API key').fill('test-key');await page.getByRole('button',{name:'Recognize score'}).click();await expect(page.getByText('Review transcription')).toBeVisible();await expect(page.getByText('Review the image',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Generate piano'}).click();await expect(page.getByRole('heading',{name:'Image review'})).toBeVisible({timeout:30000});});

test('QQ share message imports available audio and identifies a partial track',async({page})=>{
 await page.goto('/');
 const rate=22050,len=rate*4,b=Buffer.alloc(44+len*2);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*2,40);
 for(let i=0;i<len;i++){const t=i/rate,j=Math.floor(t),f=[261.63,329.63,392,523.25][j],amp=Math.exp(-2*(t-j))*Math.min(1,(t-j)*100);b.writeInt16LE(Math.round(13000*amp*(Math.sin(2*Math.PI*f*t)+.2*Math.sin(4*Math.PI*f*t))),44+i*2);}
 await page.route('**/api/qq-music',async route=>{expect(route.request().postDataJSON().url).toBe('https://c6.y.qq.com/base/fcgi-bin/u?__=example');await route.fulfill({status:200,contentType:'audio/wav',headers:{'X-QQ-Mid':'0039MnYb0qxYhV','X-QQ-Title':encodeURIComponent('QQ test recording'),'X-QQ-Artist':encodeURIComponent('Test artist'),'X-QQ-Duration':'180'},body:b});});
 await page.getByLabel('Music URL').fill('测试歌曲 https://c6.y.qq.com/base/fcgi-bin/u?__=example @QQ音乐');
 await page.getByRole('button',{name:'Analyze',exact:true}).click();
 await expect(page.getByRole('heading',{name:'QQ test recording'})).toBeVisible({timeout:150000});
 await expect(page.locator('.trackinfo')).toContainText('Partial audio');await expect(page.locator('.trackinfo')).toContainText('Test artist');await expect(page.getByRole('button',{name:'Play',exact:true})).toBeEnabled();
 const audio=page.locator('audio'),original=page.getByRole('button',{name:'Original audio',exact:true}),piano=page.getByRole('button',{name:'Decoded piano',exact:true});
 await expect(original).toHaveAttribute('aria-pressed','true');await expect(piano).toBeEnabled();
 await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>audio.evaluate(a=>a.currentTime)).toBeGreaterThan(.15);
 const before=await audio.evaluate(a=>a.currentTime);
 await piano.click();await expect(piano).toHaveAttribute('aria-pressed','true',{timeout:30000});await expect.poll(()=>audio.evaluate(a=>a.muted)).toBe(false);await expect.poll(()=>audio.evaluate(a=>a.currentSrc)).toMatch(/^blob:/);
 await expect.poll(()=>audio.evaluate(a=>a.currentTime)).toBeGreaterThanOrEqual(before-.15);
 await original.click();await expect(original).toHaveAttribute('aria-pressed','true');await expect.poll(()=>audio.evaluate(a=>a.muted)).toBe(false);
 if(await page.getByRole('button',{name:'Pause',exact:true}).isVisible())await page.getByRole('button',{name:'Pause',exact:true}).click();
 await audio.evaluate(a=>a.currentTime=1.5);await piano.click();await expect.poll(()=>audio.evaluate(a=>a.currentTime)).toBeCloseTo(1.5,1);
 await page.setViewportSize({width:390,height:844});await expect(piano).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.locator('.mobile').getByRole('button',{name:'Notes',exact:true}).click();await expect(page.locator('tbody tr').first()).toBeVisible();
 await expect(piano).toBeVisible();await expect(piano).toHaveAttribute('aria-pressed','true');await page.locator('.mobile').getByRole('button',{name:'Piano Roll',exact:true}).click();await page.getByRole('button',{name:'Fullscreen',exact:true}).click();await expect(page.locator('main')).toHaveClass(/immersive/);await page.setViewportSize({width:844,height:390});await expect(page.getByRole('button',{name:'Landscape orientation'})).toBeVisible();await expect.poll(async()=>{const c=await page.locator('canvas').boundingBox(),p=await page.locator('.transport').boundingBox();return c.width>600&&c.height>100&&c.y+c.height<=p.y+1;}).toBeTruthy();await expect(page.getByRole('button',{name:'Play',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Back 5 seconds'})).toBeVisible();await expect(page.getByRole('button',{name:'Forward 5 seconds'})).toBeVisible();await page.getByRole('button',{name:'Exit fullscreen'}).click();await expect(page.locator('main')).not.toHaveClass(/immersive/);await page.setViewportSize({width:390,height:844});await expect(page.getByLabel('Music URL')).toBeHidden();await page.getByRole('button',{name:'Import another song'}).click();await expect(page.getByLabel('Music URL')).toBeVisible();await page.getByRole('button',{name:'Hide import controls'}).click();await expect(page.getByLabel('Music URL')).toBeHidden();await page.getByRole('combobox',{name:'Keyboard range'}).click();await page.getByRole('option',{name:'3 octaves'}).click();await expect.poll(async()=>{const [lo,hi]=(await page.locator('canvas').getAttribute('data-range')).split(':').map(Number);return hi-lo<=36;}).toBeTruthy();await expect.poll(async()=>{const c=await page.locator('canvas').boundingBox(),p=await page.locator('.transport').boundingBox();return c.width>340&&c.y+c.height<=p.y+1&&p.height<125;}).toBeTruthy();
});

test('portrait auto range, shared fullscreen and repeated dropdown taps',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();await page.goto('/');
 const select=page.getByRole('combobox',{name:'Keyboard range'}),menu=page.getByRole('listbox',{name:'Keyboard range'});
 await select.tap();await expect(menu).toBeVisible();await select.tap();await expect(menu).toHaveCount(0);
 await select.tap();await page.getByRole('option',{name:'Auto range',exact:true}).tap();await expect(menu).toHaveCount(0);
 await select.tap();await page.getByRole('option',{name:'88 keys',exact:true}).tap();await expect.poll(()=>page.locator('canvas').getAttribute('data-range')).toBe('21:108');
 await select.tap();await page.getByRole('option',{name:'Auto range',exact:true}).tap();await expect.poll(async()=>{const [lo,hi]=(await page.locator('canvas').getAttribute('data-range')).split(':').map(Number);return hi-lo<=48;}).toBeTruthy();
 await expect(page.getByRole('button',{name:'Lower octave'})).toBeVisible();
 await select.tap();await page.locator('.trackinfo').tap();await expect(menu).toHaveCount(0);
 for(const [view,selector] of [['Piano Roll','.roll-canvas'],['Sheet Music','.score-viewport:visible'],['Jianpu','.jp-viewport'],['Notes','.tablewrap']]){
  await page.locator('.mobile').getByRole('button',{name:view,exact:true}).tap();
  await page.getByRole('button',{name:'Fullscreen',exact:true}).tap();await expect(page.locator('main')).toHaveClass(/immersive/);
  await expect(page.getByRole('button',{name:'Play',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Back 5 seconds'})).toBeVisible();
  await expect.poll(async()=>{const v=await page.locator(selector).boundingBox(),p=await page.locator('.transport').boundingBox();return !!v&&!!p&&v.width>300&&v.y+v.height<=p.y+1;}).toBeTruthy();
  await page.getByRole('button',{name:'Exit fullscreen'}).tap();await expect(page.locator('main')).not.toHaveClass(/immersive/);
 }
 await context.close();
});

test('mobile document scrolls natively and player keeps export in More',async({page})=>{await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.locator('.top .brand')).toBeVisible();await page.locator('canvas').hover();await page.mouse.wheel(0,160);await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(20);await page.evaluate(()=>window.scrollTo(0,0));await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);await expect(page.locator('.transport').getByRole('button',{name:'Export transcription'})).toHaveCount(0);await expect(page.locator('.transport').getByRole('button',{name:'Loop',exact:true})).toBeVisible();await page.getByRole('button',{name:'More playback options'}).click();await expect(page.getByRole('dialog').getByRole('button',{name:'Export transcription'})).toBeVisible();});

test('hand practice uses the same notes as the roll, resets on Original, and exports matching MIDI',async({page})=>{
 await page.goto('/');
 // Seed a controlled local library song with non-overlapping left and right
 // note windows so the rendered PCM can be checked independently of the model.
 await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const b=new ArrayBuffer(44+24000*3*2),v=new DataView(b),str=(i,s)=>{for(let k=0;k<s.length;k++)v.setUint8(i+k,s.charCodeAt(k));};str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,b.byteLength-44,true);await new Promise((resolve,reject)=>{const tx=db.transaction('songs','readwrite');tx.objectStore('songs').put({id:'hand-test',title:'Hand test',created:Date.now(),duration:3,blob:new Blob([b],{type:'audio/wav'}),notes:[{midi:48,start:.1,end:.17,velocity:.5,hand:'left'},{midi:48,start:.17,end:.4,velocity:.5,hand:'left'},{midi:72,start:1.3,end:1.8,velocity:.5,hand:'right'}],harmony:{estimatedBpm:120},version:2});tx.oncomplete=resolve;tx.onerror=reject;});db.close();});
 await page.reload();await page.locator('.topactions').getByRole('button',{name:'Library'}).click();await page.getByText('Hand test',{exact:true}).click();
 const select=page.getByRole('combobox',{name:'Practice hand'}),audio=page.locator('audio'),canvas=page.locator('canvas');
 async function choose(label){await expect(select).toBeEnabled();if(await select.getAttribute('aria-expanded')!=='true')await select.click();await expect(page.getByRole('option',{name:label,exact:true})).toBeVisible({timeout:5000});await page.getByRole('option',{name:label,exact:true}).click();await expect(page.locator('.transport')).toHaveAttribute('aria-busy','false',{timeout:30000});await expect(select).toContainText(label);}
 async function seek(t){await audio.evaluate((a,t)=>{a.currentTime=t;},t);}
 async function energy(){return audio.evaluate(async a=>{const d=new DataView(await (await fetch(a.src)).arrayBuffer()),sr=d.getUint32(24,true),sum=(x,y)=>{let e=0;for(let i=Math.round(x*sr);i<Math.round(y*sr);i++){const l=d.getInt16(44+i*4,true),r=d.getInt16(46+i*4,true);e+=l*l+r*r;}return e;};return [sum(.15,.35),sum(1.4,1.7)];});}
 await choose('Right hand');await expect(page.getByRole('button',{name:'Decoded piano',exact:true})).toHaveAttribute('aria-pressed','true');let e=await energy();expect(e[0]).toBe(0);expect(e[1]).toBeGreaterThan(0);await seek(1.5);await expect.poll(()=>canvas.getAttribute('data-active-pitches')).toBe('72');
 await choose('Left hand');e=await energy();expect(e[0]).toBeGreaterThan(0);const leftTail=e[1];expect(leftTail).toBeLessThan(e[0]);await seek(.2);await expect.poll(()=>canvas.getAttribute('data-active-pitches')).toBe('48');
 await choose('Both hands');e=await energy();expect(e[0]).toBeGreaterThan(0);expect(e[1]).toBeGreaterThan(leftTail);
 await choose('Right hand');await page.getByRole('button',{name:'Original audio',exact:true}).click();await expect(page.locator('.transport')).toHaveAttribute('aria-busy','false');await expect(select).toContainText('Both hands');
 await page.getByRole('button',{name:'More playback options'}).click();await page.getByRole('button',{name:'Export transcription'}).click();const download=page.waitForEvent('download');await page.getByRole('menuitem',{name:/MIDI file/}).click();expect((await download).suggestedFilename()).toMatch(/\.mid$/);
});

test('detection profile selection actually re-analyzes saved audio and rebuilds the piano source',async({page})=>{
 await page.goto('/');
 const rate=22050,len=rate*4,b=Buffer.alloc(44+len*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*2,40);
 for(let i=0;i<len;i++){const t=i/rate,j=Math.floor(t),f=[261.63,329.63,392,523.25][j],amp=Math.exp(-2*(t-j))*Math.min(1,(t-j)*100);b.writeInt16LE(Math.round(13000*amp*(Math.sin(2*Math.PI*f*t)+.2*Math.sin(4*Math.PI*f*t))),44+i*2);}
 await page.getByLabel('Upload audio').setInputFiles({name:'Profile benchmark.wav',mimeType:'audio/wav',buffer:b});
 await expect(page.getByRole('heading',{name:'Profile benchmark',exact:true})).toBeVisible({timeout:120000});
 await page.getByRole('button',{name:'Decoded piano',exact:true}).click();await expect(page.getByRole('button',{name:'Decoded piano',exact:true})).toHaveAttribute('aria-pressed','true',{timeout:30000});
 const audio=page.locator('audio');await audio.evaluate(a=>a.currentTime=1.1);
 const previous=await audio.evaluate(a=>a.src);
 async function change(label,profile){
  await page.getByRole('button',{name:'More playback options'}).click();await expect(page.getByRole('combobox',{name:'Piano articulation'})).toHaveCount(0);await page.getByRole('combobox',{name:'Detection detail'}).click();await page.getByRole('option',{name:label,exact:true}).click();
  await expect(page.getByRole('heading',{name:'Profile benchmark ('+profile+')',exact:true})).toBeVisible({timeout:120000});
  await expect(page.locator('.trackinfo')).toContainText(profile);await expect(page.getByRole('button',{name:'Decoded piano',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect.poll(()=>audio.evaluate(a=>a.readyState)).toBeGreaterThan(0);await expect.poll(()=>audio.evaluate(a=>a.currentTime)).toBeCloseTo(1.1,1);
 }
 await change('Clean (fewer notes)','clean');expect(await audio.evaluate(a=>a.src)).not.toBe(previous);
 await change('Detailed (more notes)','detailed');
 const results=await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return new Promise((resolve,reject)=>{const r=db.transaction('songs').objectStore('songs').getAll();r.onsuccess=()=>{db.close();resolve(r.result.filter(s=>s.title.startsWith('Profile benchmark')).map(s=>({id:s.id,profile:s.profile,version:s.version,notes:s.notes.length,hash:s.audioHash,timing:s.diagnostics?.timings})));};r.onerror=()=>reject(r.error);});});
 expect(results.map(r=>r.profile).sort()).toEqual(['balanced','clean','detailed']);expect(new Set(results.map(r=>r.id)).size).toBe(3);expect(new Set(results.map(r=>r.hash)).size).toBe(1);expect(results.every(r=>r.version===14&&r.notes>0)).toBeTruthy();expect(results.filter(r=>r.profile!=='balanced').every(r=>r.timing?.cached===true)).toBeTruthy();console.log('Profile benchmark: '+JSON.stringify(results.map(({profile,notes,timing})=>({profile,notes,timing}))));
});

test('desktop playback shortcuts work in studio and fullscreen, without stealing input keys',async({page})=>{
 await page.goto('/');
 // A long silent source with known note data isolates transport behavior.
 await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const rate=8000,b=new ArrayBuffer(44+rate*30*2),v=new DataView(b),str=(i,s)=>{for(let k=0;k<s.length;k++)v.setUint8(i+k,s.charCodeAt(k));};str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,b.byteLength-44,true);await new Promise((resolve,reject)=>{const tx=db.transaction('songs','readwrite');tx.objectStore('songs').put({id:'shortcut-test',title:'Shortcut test',created:Date.now(),duration:30,blob:new Blob([b],{type:'audio/wav'}),notes:[{midi:60,start:1,end:2,velocity:.5,hand:'right'}],harmony:{estimatedBpm:120},version:5});tx.oncomplete=resolve;tx.onerror=reject;});db.close();});
 await page.reload();await page.locator('.topactions').getByRole('button',{name:'Library'}).click();await page.getByText('Shortcut test',{exact:true}).click();
 const audio=page.locator('audio');await expect.poll(()=>audio.evaluate(a=>a.readyState)).toBeGreaterThan(0);
 const blur=()=>page.evaluate(()=>document.activeElement?.blur());const position=()=>audio.evaluate(a=>a.currentTime);
 await blur();await page.keyboard.press('Space');await expect.poll(()=>audio.evaluate(a=>a.paused)).toBe(false);await page.keyboard.press('Space');await expect.poll(()=>audio.evaluate(a=>a.paused)).toBe(true);
 await audio.evaluate(a=>a.currentTime=10);await page.keyboard.press('ArrowRight');await expect.poll(position).toBeCloseTo(15,1);await page.keyboard.press('ArrowLeft');await expect.poll(position).toBeCloseTo(10,1);
 await audio.evaluate(a=>a.currentTime=1);await page.keyboard.press('ArrowLeft');await expect.poll(position).toBe(0);
 await audio.evaluate(a=>a.currentTime=29);await page.keyboard.press('ArrowRight');await expect.poll(position).toBeCloseTo(30,1);
 await audio.evaluate(a=>a.currentTime=10);
 const input=page.getByLabel('Music URL');await input.fill('test');await input.focus();await page.keyboard.press('End');await page.keyboard.press('Space');await page.keyboard.press('ArrowLeft');await expect(input).toHaveValue('test ');await expect.poll(position).toBeCloseTo(10,1);
 const select=page.getByRole('combobox',{name:'Playback speed'});await select.click();await page.keyboard.press('ArrowRight');await expect.poll(position).toBeCloseTo(10,1);await page.keyboard.press('Escape');await expect(page.getByRole('listbox')).toHaveCount(0);
 await page.getByRole('button',{name:'Fullscreen',exact:true}).click();await expect(page.locator('main')).toHaveClass(/immersive/);await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBeTruthy();await blur();await page.keyboard.press('ArrowRight');await expect.poll(position).toBeCloseTo(15,1);await page.keyboard.press('Space');await expect.poll(()=>audio.evaluate(a=>a.paused)).toBe(false);await page.keyboard.press('Space');await expect.poll(()=>audio.evaluate(a=>a.paused)).toBe(true);await page.getByRole('button',{name:'Exit fullscreen'}).click();
});


test('loaded mobile studio scrolls with the document without resizing the roll',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});await new Promise((resolve,reject)=>{const tx=db.transaction('songs','readwrite');tx.objectStore('songs').put({id:'header-scroll',title:'Header scroll',created:Date.now(),duration:4,blob:new Blob([new Uint8Array([82,73,70,70,38,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,64,31,0,0,128,62,0,0,2,0,16,0,100,97,116,97,2,0,0,0,0,0])],{type:'audio/wav'}),notes:[{midi:60,start:0,end:1,velocity:.5,hand:'right'}],harmony:{estimatedBpm:120},version:8});tx.oncomplete=resolve;tx.onerror=reject;});db.close();});
 await page.reload();await page.locator('.bottom').getByRole('button',{name:'Library'}).click();await page.getByText('Header scroll',{exact:true}).click();await expect(page.locator('main')).toHaveClass(/has-song/);
 await page.evaluate(()=>window.scrollTo(0,0));const before=await page.evaluate(()=>({height:document.querySelector('.header-shell').offsetHeight,roll:document.querySelector('canvas').getBoundingClientRect().height,main:document.querySelector('main').offsetHeight}));
 await page.evaluate(()=>window.scrollTo(0,25));await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(25);
 const middle=await page.locator('.header-shell').boundingBox();expect(middle.y).toBeCloseTo(-25,0);expect(middle.height).toBeCloseTo(before.height,0);
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThanOrEqual(before.height-2);
 expect(await page.locator('main').evaluate(el=>el.offsetHeight)).toBe(before.main);expect((await page.locator('canvas').boundingBox()).height).toBeCloseTo(before.roll,0);
 await page.evaluate(()=>window.scrollTo(0,0));await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);expect((await page.locator('.header-shell').boundingBox()).y).toBeCloseTo(0,0);
});

test('polyphonic recording benchmark measures real model precision, recall and timing',async({page})=>{
 await page.goto('/');
 const expected=[{midi:48,start:.15,end:.9},{midi:60,start:.15,end:.48},{midi:64,start:.15,end:.90},{midi:60,start:.62,end:1.05},{midi:67,start:1.16,end:1.62},{midi:55,start:1.16,end:1.82}];
 const rate=22050,len=rate*3,b=Buffer.alloc(44+len*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*2,40);
 for(let i=0;i<len;i++){const t=i/rate;let v=0;for(const n of expected){const age=t-n.start;if(age<0||t>=n.end)continue;const hz=440*2**((n.midi-69)/12),env=Math.min(1,age/.008,(n.end-t)/.018)*Math.exp(-age*1.5);v+=.16*env*(Math.sin(2*Math.PI*hz*age)+.16*Math.sin(4*Math.PI*hz*age)+.05*Math.sin(6*Math.PI*hz*age));}b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+2*i);}
 await page.getByLabel('Upload audio').setInputFiles({name:'Polyphonic accuracy benchmark.wav',mimeType:'audio/wav',buffer:b});await expect(page.getByRole('heading',{name:'Polyphonic accuracy benchmark'})).toBeVisible({timeout:150000});
 const notes=await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return new Promise((resolve,reject)=>{const r=db.transaction('songs').objectStore('songs').getAll();r.onsuccess=()=>{db.close();resolve(r.result.find(x=>x.title==='Polyphonic accuracy benchmark')?.notes||[]);};r.onerror=reject;});});
 const used=new Set(),errors=[];for(const n of expected){const i=notes.map((x,i)=>({i,error:x.midi===n.midi&&!used.has(i)?Math.abs(x.start-n.start):Infinity})).sort((a,b)=>a.error-b.error)[0];if(i&&i.error<=.15){used.add(i.i);errors.push(i.error);}}
 const metrics={expected:expected.length,detected:notes.length,matched:used.size,precision:used.size/Math.max(1,notes.length),recall:used.size/expected.length,meanOnsetErrorMs:errors.length?Math.round(errors.reduce((a,b)=>a+b,0)*1000/errors.length):null};
 console.log('Polyphonic accuracy benchmark: '+JSON.stringify(metrics));
 expect(used.size).toBeGreaterThanOrEqual(3);expect(notes.length).toBeGreaterThan(0);
});

test('keyboard native pan preserves zoom and time, supports touch and trackpad',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.goto('/');
 const select=page.getByRole('combobox',{name:'Keyboard range'}),roll=page.getByRole('region',{name:'Scrollable piano keyboard'}),canvas=page.locator('canvas');
 await select.tap();await page.getByRole('option',{name:'3 octaves',exact:true}).tap();await expect(roll).toHaveAttribute('data-pannable','true');
 const left=()=>roll.evaluate(e=>e.scrollLeft),before=await left(),initialRange=await canvas.getAttribute('data-range');
 await page.getByRole('button',{name:'Higher octave'}).tap();await expect.poll(left).toBeGreaterThan(before+10);await expect.poll(()=>canvas.getAttribute('data-range')).not.toBe(initialRange);
 const old=await left();await roll.evaluate(e=>e.scrollBy({left:-35,behavior:'instant'}));await expect.poll(left).toBeLessThan(old);
 const box=await roll.boundingBox(),session=await context.newCDPSession(page);const x=box.x+box.width*.72,y=box.y+Math.min(box.height*.4,100);
 const previous=await left();await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=8;i++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*16,y}]});await page.waitForTimeout(16);}await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect.poll(left).toBeGreaterThan(previous+15);
 await expect.poll(()=>page.locator('audio').evaluate(a=>a.currentTime)).toBe(0);
 await select.tap();await page.getByRole('option',{name:'88 keys',exact:true}).tap();await expect(roll).toHaveAttribute('data-pannable','false');await expect.poll(()=>canvas.getAttribute('data-range')).toBe('21:108');await context.close();
 const desktop=await browser.newContext({viewport:{width:1280,height:800}});const p=await desktop.newPage();await p.goto('/');
 await p.getByRole('combobox',{name:'Keyboard range'}).click();await p.getByRole('option',{name:'3 octaves',exact:true}).click();
 const d=p.getByRole('region',{name:'Scrollable piano keyboard'});await expect(d).toHaveAttribute('data-pannable','true');await d.hover();await d.evaluate(e=>e.scrollLeft=0);await p.mouse.wheel(140,0);await expect.poll(()=>d.evaluate(e=>e.scrollLeft)).toBeGreaterThan(50);
 const prev=await d.evaluate(e=>e.scrollLeft);await p.keyboard.down('Shift');await p.mouse.wheel(0,100);await p.keyboard.up('Shift');await expect.poll(()=>d.evaluate(e=>e.scrollLeft)).toBeGreaterThan(prev+30);
 const b=await d.boundingBox(),initial=await d.evaluate(e=>e.scrollLeft);await p.mouse.move(b.x+b.width*.6,b.y+40);await p.mouse.down();await p.mouse.move(b.x+b.width*.6-80,b.y+40,{steps:8});await p.mouse.up();await expect.poll(()=>d.evaluate(e=>e.scrollLeft)).toBeGreaterThan(initial+30);
 await desktop.close();
});

test('polyphonic recording with percussion and broadband noise measures extra notes',async({page})=>{
 await page.goto('/');
 const expected=[{midi:48,start:.15,end:.9},{midi:60,start:.15,end:.48},{midi:64,start:.15,end:.90},{midi:60,start:.62,end:1.05},{midi:67,start:1.16,end:1.62},{midi:55,start:1.16,end:1.82}];
 const rate=22050,len=rate*3,b=Buffer.alloc(44+len*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*2,40);
 let seed=27419;for(let i=0;i<len;i++){const t=i/rate;let v=0;for(const n of expected){const age=t-n.start;if(age<0||t>=n.end)continue;const hz=440*2**((n.midi-69)/12),env=Math.min(1,age/.008,(n.end-t)/.018)*Math.exp(-age*1.5);v+=.16*env*(Math.sin(2*Math.PI*hz*age)+.16*Math.sin(4*Math.PI*hz*age)+.05*Math.sin(6*Math.PI*hz*age));}const pulse=t%0.5;seed=(Math.imul(seed,1664525)+1013904223)>>>0;v+=(seed/4294967296-.5)*(.016+.18*Math.exp(-pulse*40));v+=.20*Math.exp(-pulse*34)*Math.sin(2*Math.PI*(52*pulse+2.5*(1-Math.exp(-pulse*35))));b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+2*i);}
 await page.getByLabel('Upload audio').setInputFiles({name:'Noisy polyphonic benchmark.wav',mimeType:'audio/wav',buffer:b});await expect(page.getByRole('heading',{name:'Noisy polyphonic benchmark'})).toBeVisible({timeout:150000});
 const notes=await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return new Promise((resolve,reject)=>{const r=db.transaction('songs').objectStore('songs').getAll();r.onsuccess=()=>{db.close();resolve(r.result.find(x=>x.title==='Noisy polyphonic benchmark')?.notes||[]);};r.onerror=reject;});});
 const used=new Set(),errors=[];for(const n of expected){const i=notes.map((x,i)=>({i,error:x.midi===n.midi&&!used.has(i)?Math.abs(x.start-n.start):Infinity})).sort((a,b)=>a.error-b.error)[0];if(i&&i.error<=.15){used.add(i.i);errors.push(i.error);}}
 const metrics={expected:expected.length,detected:notes.length,matched:used.size,precision:used.size/Math.max(1,notes.length),recall:used.size/expected.length,meanOnsetErrorMs:errors.length?Math.round(errors.reduce((a,b)=>a+b,0)*1000/errors.length):null};
 console.log('Noisy polyphonic benchmark: '+JSON.stringify(metrics));
 expect(used.size).toBeGreaterThanOrEqual(4);expect(metrics.precision).toBeGreaterThanOrEqual(.5);
});

test('pinch and trackpad zoom preserve keyboard anchor, playback time and native page scale',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.goto('/');
 const roll=page.getByRole('region',{name:'Scrollable piano keyboard'}),canvas=page.locator('canvas'),select=page.getByRole('combobox',{name:'Keyboard range'});
 await select.tap();await page.getByRole('option',{name:'3 octaves',exact:true}).tap();
 const ratio=()=>roll.evaluate(el=>Number(el.dataset.zoom));const initial=await ratio(),box=await roll.boundingBox(),session=await context.newCDPSession(page),cx=box.x+box.width/2,cy=box.y+Math.min(80,box.height/2);
 const pinch=async(a,b)=>{const pts=d=>[{x:cx-d,y:cy,id:0},{x:cx+d,y:cy,id:1}];await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(a)});for(let i=1;i<=8;i++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(a+(b-a)*i/8)});await page.waitForTimeout(16);}await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 await pinch(35,70);await expect.poll(ratio).toBeGreaterThan(initial*1.4);const expanded=await ratio();await pinch(70,35);await expect.poll(ratio).toBeLessThan(expanded*.8);
 expect(await page.evaluate(()=>visualViewport.scale)).toBeCloseTo(1,1);expect(await page.locator('audio').evaluate(a=>a.currentTime)).toBe(0);
 await page.getByRole('button',{name:'Reset piano roll zoom'}).tap();await expect.poll(ratio).toBeCloseTo(initial,1);await context.close();
 const desktop=await browser.newContext({viewport:{width:1280,height:800}});const p=await desktop.newPage();await p.goto('/');const d=p.getByRole('region',{name:'Scrollable piano keyboard'});
 await p.getByRole('combobox',{name:'Keyboard range'}).click();await p.getByRole('option',{name:'3 octaves',exact:true}).click();
 await d.hover();const old=await d.evaluate(el=>Number(el.dataset.zoom));const pos=await d.boundingBox();await p.mouse.move(pos.x+pos.width/2,pos.y+50);await p.keyboard.down('Control');await p.mouse.wheel(0,-90);await p.keyboard.up('Control');await expect.poll(()=>d.evaluate(el=>Number(el.dataset.zoom))).toBeGreaterThan(old);
 await p.getByRole('button',{name:'Zoom out piano roll'}).click();await expect.poll(()=>d.evaluate(el=>Number(el.dataset.zoom))).toBeLessThan(old*2.1);await p.getByRole('button',{name:'Reset piano roll zoom'}).click();await expect.poll(()=>d.evaluate(el=>Number(el.dataset.zoom))).toBeCloseTo(old,1);await desktop.close();
});

test('mixed recording benchmark reports quiet and rapid note sensitivity',async({page})=>{
 await page.goto('/');
 const expected=[{midi:48,start:.15,end:.9},{midi:60,start:.15,end:.48},{midi:64,start:.15,end:.90},{midi:60,start:.62,end:1.05},{midi:67,start:1.16,end:1.62},{midi:55,start:1.16,end:1.82},{midi:76,start:.32,end:.44,amp:.035},{midi:74,start:.96,end:1.04,amp:.045},{midi:72,start:1.42,end:1.50,amp:.045}];
 const rate=22050,len=rate*3,b=Buffer.alloc(44+len*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*2,40);
 let seed=27419;for(let i=0;i<len;i++){const t=i/rate;let v=0;for(const n of expected){const age=t-n.start;if(age<0||t>=n.end)continue;const hz=440*2**((n.midi-69)/12),env=Math.min(1,age/.008,(n.end-t)/.018)*Math.exp(-age*1.5);v+=(n.amp??.16)*env*(Math.sin(2*Math.PI*hz*age)+.16*Math.sin(4*Math.PI*hz*age)+.05*Math.sin(6*Math.PI*hz*age));}const pulse=t%0.5;seed=(Math.imul(seed,1664525)+1013904223)>>>0;v+=(seed/4294967296-.5)*(.016+.18*Math.exp(-pulse*40));v+=.20*Math.exp(-pulse*34)*Math.sin(2*Math.PI*(52*pulse+2.5*(1-Math.exp(-pulse*35))));b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+2*i);}
 await page.getByLabel('Upload audio').setInputFiles({name:'Quiet-note sensitivity benchmark.wav',mimeType:'audio/wav',buffer:b});await expect(page.getByRole('heading',{name:'Quiet-note sensitivity benchmark'})).toBeVisible({timeout:150000});
 const notes=await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vivikeys',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return new Promise((resolve,reject)=>{const r=db.transaction('songs').objectStore('songs').getAll();r.onsuccess=()=>{db.close();resolve(r.result.find(x=>x.title==='Quiet-note sensitivity benchmark')?.notes||[]);};r.onerror=reject;});});
 const used=new Set(),errors=[];let quietMatched=0;for(const n of expected){const i=notes.map((x,i)=>({i,error:x.midi===n.midi&&!used.has(i)?Math.abs(x.start-n.start):Infinity})).sort((a,b)=>a.error-b.error)[0];if(i&&i.error<=.15){used.add(i.i);errors.push(i.error);if(n.amp)quietMatched++;}}
 const metrics={quietExpected:3,quietMatched,expected:expected.length,detected:notes.length,matched:used.size,precision:used.size/Math.max(1,notes.length),recall:used.size/expected.length,meanOnsetErrorMs:errors.length?Math.round(errors.reduce((a,b)=>a+b,0)*1000/errors.length):null};
 console.log('Quiet-note sensitivity benchmark: '+JSON.stringify(metrics));
 expect(used.size).toBeGreaterThanOrEqual(5);expect(metrics.precision).toBeGreaterThanOrEqual(.5);
});

test('YouTube Music normalizes video URL and retains authorized upload fallback on challenge',async({page})=>{
 await page.route('**/api/youtube/extract',async route=>{expect(route.request().postDataJSON().url).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');await route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'YOUTUBE_BOT_CHALLENGE',message:'Bot verification required'})});});
 await page.goto('/');await page.getByLabel('Music URL').fill('https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=example');await page.getByRole('button',{name:'Analyze',exact:true}).click();
 await expect(page.getByText('YouTube audio unavailable',{exact:true})).toBeVisible();await expect(page.getByLabel('Attach authorized YouTube audio')).toBeVisible();await expect(page.getByRole('link',{name:'Open video'})).toHaveAttribute('href','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

test('piano roll MP4 exports an actual synchronized half-speed audio/video file',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Import score',exact:true}).click();await page.getByRole('button',{name:'Jianpu text'}).click();await page.getByLabel('Score title').fill('MP4 practice');await page.getByLabel('Right hand notation').fill('1 2 3 5');await page.getByLabel('Left hand notation').fill('1, - 5, -');await page.getByRole('button',{name:'Read score'}).click();await page.getByRole('button',{name:'Generate piano'}).click();await expect(page.getByRole('heading',{name:'MP4 practice'})).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Export piano roll video'}).click();await expect(page.getByRole('dialog',{name:'Export piano roll video'})).toBeVisible();
 for(const [label,option] of [['Video export speed','0.5×'],['Video resolution','720p'],['Video frame rate','30 FPS']]){await page.getByRole('combobox',{name:label}).click();await page.getByRole('option',{name:option,exact:true}).click();}
 await page.getByLabel('Video end seconds').fill('1');
 await page.getByRole('button',{name:'Export MP4',exact:true}).click();
 const ready=page.getByRole('link',{name:/Download MP4/}),unsupported=page.getByText(/This browser cannot encode H.264|MP4 export requires a browser/);
 await expect(ready.or(unsupported)).toBeVisible({timeout:120000});
 if(await unsupported.isVisible()){test.skip(true,'Browser has no H.264 encoder');return;}
 const downloadPromise=page.waitForEvent('download');await ready.click();const download=await downloadPromise;
 expect(download.suggestedFilename()).toMatch(/\.mp4$/);const {readFile}=await import('node:fs/promises');const bytes=await readFile(await download.path());expect(bytes.subarray(4,8).toString()).toBe('ftyp');
 const {Input,BlobSource,ALL_FORMATS}=await import('mediabunny');const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack();expect(video).toBeTruthy();expect(audio).toBeTruthy();expect(video.codec).toBe('avc');expect(audio.codec).toBe('aac');expect(await input.computeDuration()).toBeCloseTo(2,1);input.dispose();
});

test('YouTube upstream cooldown 503 is not retried as a cold start',async({page})=>{
 let attempts=0;await page.route('**/api/youtube/extract',async route=>{attempts++;await route.fulfill({status:503,headers:{'Retry-After':'1800'},contentType:'application/json',body:JSON.stringify({code:'YOUTUBE_RATE_LIMITED',message:'Upstream rate limit'})});});
 await page.goto('/');await page.getByLabel('Music URL').fill('https://music.youtube.com/watch?v=dQw4w9WgXcQ');await page.getByRole('button',{name:'Analyze',exact:true}).click();await expect(page.getByText('YouTube audio unavailable',{exact:true})).toBeVisible();expect(attempts).toBe(1);
});

test('decoded piano audio export downloads actual MP3 rather than MIDI',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Import score',exact:true}).click();await page.getByRole('button',{name:'Jianpu text'}).click();await page.getByLabel('Score title').fill('MP3 practice');await page.getByLabel('Right hand notation').fill('1 2 3 5');await page.getByLabel('Left hand notation').fill('1, - 5, -');await page.getByRole('button',{name:'Read score'}).click();await page.getByRole('button',{name:'Generate piano'}).click();await expect(page.getByRole('heading',{name:'MP3 practice'})).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'More playback options'}).click();await page.getByRole('button',{name:'Export transcription'}).click();const pending=page.waitForEvent('download',{timeout:60000});await page.getByRole('menuitem',{name:/Decoded piano audio.*\.mp3/}).click();const download=await pending;expect(download.suggestedFilename()).toMatch(/\.mp3$/);
 const {readFile}=await import('node:fs/promises'),bytes=await readFile(await download.path());expect(bytes.length).toBeGreaterThan(1000);expect(bytes.subarray(0,4).toString()).not.toBe('MThd');const {Input,BlobSource,ALL_FORMATS}=await import('mediabunny');const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});expect((await input.getPrimaryAudioTrack()).codec).toBe('mp3');expect(await input.computeDuration()).toBeGreaterThan(0);input.dispose();
});

test('desktop library dropdown searches, toggles, and keeps the studio mounted',async({page})=>{
 await page.setViewportSize({width:1280,height:800});await page.goto('/');
 const trigger=page.locator('.topactions').getByRole('button',{name:'Library',exact:true}),panel=page.getByRole('dialog',{name:'Song Library'}),canvas=page.locator('.roll-canvas canvas');
 await canvas.evaluate(el=>el.dataset.libraryProbe='retained');await trigger.click();await expect(panel).toBeVisible();await expect(canvas).toBeVisible();await expect(panel.getByText('No saved songs yet.')).toBeVisible();
 await panel.getByLabel('Search saved songs').fill('missing');await expect(panel.getByRole('button',{name:'Clear search'})).toBeVisible();await panel.getByRole('button',{name:'Clear search'}).click();await expect(panel.getByLabel('Search saved songs')).toHaveValue('');await trigger.click();await expect(panel).toHaveCount(0);await trigger.click();await expect(panel).toBeVisible();await page.keyboard.press('Escape');await expect(panel).toHaveCount(0);await expect(canvas).toHaveAttribute('data-library-probe','retained');
 await page.setViewportSize({width:390,height:844});await page.locator('.bottom').getByRole('button',{name:'Library'}).click();await expect(page.getByRole('heading',{name:'Song Library'})).toBeVisible();
});

test('Suno song link imports public audio and runs real transcription',async({page})=>{
 const id='12345678-1234-1234-1234-123456789abc',rate=22050,len=rate*2,b=Buffer.alloc(44+len*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*2,40);for(let i=0;i<len;i++){const t=i/rate;b.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*261.626*t)*Math.min(1,t*100)*Math.exp(-t)),44+i*2);}
 await page.route('https://cdn1.suno.ai/'+id+'.mp3',route=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'audio/wav'},body:b}));
 await page.goto('/');await page.getByLabel('Music URL').fill('https://suno.com/song/'+id);await page.getByRole('button',{name:'Analyze',exact:true}).click();await expect(page.getByRole('heading',{name:'Suno 12345678'})).toBeVisible({timeout:120000});await expect(page.getByRole('button',{name:'Play',exact:true})).toBeEnabled();
});


test('unavailable YouTube backend keeps a reference and supports an explicit iframe preview',async({page})=>{
 await page.route('**/api/youtube/extract',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({code:'BACKEND_UNAVAILABLE',error:'Unavailable'})}));
 await page.route('https://www.youtube-nocookie.com/embed/**',route=>route.fulfill({status:200,contentType:'text/html',body:'Reference player fixture'}));
 await page.goto('/');await page.getByLabel('Music URL').fill('https://youtu.be/dQw4w9WgXcQ');await page.getByRole('button',{name:'Analyze',exact:true}).click();
 await expect(page.getByText('YouTube audio unavailable',{exact:true})).toBeVisible();
 await expect(page.locator('iframe[title="YouTube reference player"]')).toHaveCount(0);await page.getByRole('button',{name:'Show reference player'}).click();
 await expect(page.locator('iframe[title="YouTube reference player"]')).toHaveAttribute('src','https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
 await expect(page.getByLabel('Attach authorized YouTube audio')).toBeVisible();
});
test('Spotify link is handled as listening reference, never sent to an extractor',async({page})=>{
 let requests=0;await page.route('**/api/youtube/extract',route=>{requests++;return route.abort();});
 await page.route('https://open.spotify.com/embed/**',route=>route.fulfill({status:200,contentType:'text/html',body:'Spotify reference fixture'}));
 await page.goto('/');await page.getByLabel('Music URL').fill('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=test');await page.getByRole('button',{name:'Analyze',exact:true}).click();
 await expect(page.getByText('Spotify listening reference',{exact:true})).toBeVisible();expect(requests).toBe(0);await expect(page.getByLabel('Attach authorized Spotify audio')).toBeVisible();
 await page.getByRole('button',{name:'Show reference player'}).click();await expect(page.locator('iframe[title="Spotify reference player"]')).toHaveAttribute('src','https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');
 await page.getByRole('button',{name:'Hide reference player'}).click();await expect(page.locator('iframe[title="Spotify reference player"]')).toHaveCount(0);
});

test('authorized tab recording handles missing audio without leaving screen sharing active',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;const stream=canvas.captureStream(5);window.__testDisplayTracks=stream.getTracks();return stream;}});});
 await page.goto('/');await page.getByRole('button',{name:'Record tab audio',exact:true}).click();const modal=page.getByRole('dialog',{name:'Record tab audio'});await expect(modal).toBeVisible();await expect(modal.getByRole('button',{name:'Start recording'})).toBeDisabled();await modal.getByRole('checkbox').check();await modal.getByRole('button',{name:'Start recording'}).click();await expect(modal.getByRole('alert')).toContainText('No tab audio was shared');expect(await page.evaluate(()=>window.__testDisplayTracks.every(t=>t.readyState==='ended'))).toBe(true);
});

test('authorized recording stops and directly analyzes the audio without a preview step',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{
   const ctx=new AudioContext(),destination=ctx.createMediaStreamDestination(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=261.626;gain.gain.value=.15;osc.connect(gain).connect(destination);osc.start();await ctx.resume();window.__recordContext=ctx;
   const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
   const tracks=[...canvas.captureStream(5).getVideoTracks(),...destination.stream.getAudioTracks()];window.__testDisplayTracks=tracks;
   return new MediaStream(tracks);
  }});
 });
 await page.goto('/');await page.getByRole('button',{name:'Record tab audio',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'Record tab audio'});await modal.getByLabel('Recording title').fill('One-shot recording');await modal.getByRole('checkbox').check();await modal.getByRole('button',{name:'Start recording'}).click();
 await expect(modal.getByText('Recording shared audio')).toBeVisible();await page.waitForTimeout(1800);await modal.getByRole('button',{name:'Stop & analyze'}).click();
 await expect(modal).toHaveCount(0);await expect(page.getByRole('heading',{name:'One-shot recording'})).toBeVisible({timeout:180000});
 expect(await page.evaluate(()=>window.__testDisplayTracks.every(t=>t.readyState==='ended'))).toBe(true);
 await page.evaluate(()=>window.__recordContext.close());
});

test('first visit does not request model, piano samples or third-party services',async({page})=>{
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await page.goto('/');await expect(page.getByRole('heading',{name:'Your music, decoded.'})).toBeVisible();
 await page.evaluate(()=>navigator.serviceWorker.ready);await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBeTruthy();
 const cached=await page.evaluate(async()=>{const keys=await caches.keys();const result=[];for(const key of keys)for(const req of await (await caches.open(key)).keys())result.push(new URL(req.url).pathname);return result;});
 expect(cached.some(p=>p.startsWith('/model/')||p.startsWith('/grand-piano/'))).toBe(false);
 await page.getByLabel('Music URL').focus();await page.waitForTimeout(350);
 const origin=new URL(page.url()).origin;expect(requests.filter(url=>url.startsWith('http')&&!url.startsWith(origin+'/'))).toEqual([]);
 expect(requests.filter(url=>/\/model\/|\/grand-piano\//.test(url))).toEqual([]);
});
