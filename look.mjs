// The page as built, driven by real keys and mouse. The game is read, never told.
import {execSync,spawn} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const LOG=[],save=()=>writeFileSync('out/checks.jpg',LOG.join('\n'));/* the runner only brings pictures home, so the words travel under a picture's name */
const VW=800,VH=450;
const build=async()=>{execSync('npx vite build -c vite.local.config.mjs',{stdio:'inherit',env:{...process.env,HW_LOCAL_STATIC:'/tmp/built'}});spawn('npx',['vite','preview','-c','vite.local.config.mjs','--outDir','/tmp/built','--port','8099'],{stdio:'ignore',detached:true}).unref();for(let i=0;i<40;i++){try{const r=await fetch('http://localhost:8099/local-play.html');if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,1000));}throw new Error('no preview');};
const tools=(page,shot0)=>{
 const W=ms=>page.waitForTimeout(ms),read=(f,a)=>page.evaluate(f,a),say=t=>page.evaluate(x=>console.error(x),String(t).slice(0,290)),fail=[];
 const shot=async n=>{await read(()=>{const e=window.__engine;e.view.renderer.setAnimationLoop(null);});await W(400);try{await shot0(n);}finally{await read(()=>{const e=window.__engine;e.last=performance.now();e.view.renderer.setAnimationLoop(t=>e.frame(t));});}await W(200);};
 const check=async(name,ok,more='')=>{await say((ok?'OK   ':'FAIL ')+name+' '+more);if(!ok)fail.push(name);};
 const until=async(f,ms=60000,a)=>{const t=Date.now();while(Date.now()-t<ms){if(await read(f,a))return true;await W(150);}return false;};
 const st=()=>read(()=>{const e=window.__engine,v=e.fighterView,b=e.firstPerson.body,h=e.walk.hand;return{v:v&&{...v,places:v.places.length,seen:v.seen&&{deed:v.seen.deed,word:v.seen.word,can:v.seen.can}},x:b.x,z:b.z,y:b.y,yaw:b.yaw,pitch:b.pitch,lock:document.pointerLockElement===e.canvas,lift:h?.lift??0,cam:e.view.camera.position.toArray(),t:e.game.state.time,fps:e.fps};});
 const F=n=>read(n=>new Promise(r=>{let k=0;const f=()=>++k>n?r():requestAnimationFrame(f);requestAnimationFrame(f);}),n);
 // Turn the head with real movements of the mouse. At the rim of the window the hand lets go with Tab, goes back to the middle and clicks again, as a person would.
 let mx=VW/2,my=VH/2;const nudge=async(dx,dy)=>{if(mx+dx<20||mx+dx>VW-20||my+dy<20||my+dy>VH-20){await page.keyboard.press('Tab');await F(2);mx=VW/2;my=VH/2;await page.mouse.move(mx,my);await F(1);await page.mouse.down();await page.mouse.up();await until(()=>document.pointerLockElement===window.__engine.canvas,5000);await F(2);}mx+=dx;my+=dy;await page.mouse.move(mx,my);await F(2);};
 const face=async(f,a,tol=.05,ms=60000)=>{const t=Date.now();while(Date.now()-t<ms){const d=await read(([src,a])=>{const e=window.__engine,b=e.firstPerson.body,p=(0,eval)('('+src+')')(e,a);if(!p)return null;const dx=p.x-b.x,dz=p.z-b.z,yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(p.y-(b.y+1.6),Math.hypot(dx,dz));let q=yaw-b.yaw;q-=Math.PI*2*Math.floor((q+Math.PI)/(Math.PI*2));return{yaw:q,pitch:pitch-b.pitch,d:Math.hypot(dx,dz)};},[f.toString(),a]);if(!d)return null;if(Math.abs(d.yaw)<tol&&Math.abs(d.pitch)<tol)return d;const lim=(v,m)=>Math.max(-m,Math.min(m,v));await nudge(lim(-d.yaw/.0022,VW*.4),lim(-d.pitch/.0022,VH*.35));}return undefined;};
 const key=async(k,ms=0)=>{if(!ms)return page.keyboard.press(k);await page.keyboard.down(k);await W(ms);await page.keyboard.up(k);};
 const click=async(b='left',ms=40)=>{await page.mouse.down({button:b});await W(ms);await page.mouse.up({button:b});};
 return{mxy:()=>({x:mx,y:my}),F,nudge,W,read,say,shot,check,until,st,face,key,click,fail,done:()=>say(fail.length?'RESULT FAILED: '+fail.join(' | '):'RESULT ALL OK')};
};
export default async(p0,shotOld)=>{
 const {chromium}=await import('playwright'),{mkdirSync}=await import('node:fs');const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']}),page=await br.newPage();page.setDefaultTimeout(300000);await p0.close();
 page.on('console',m=>{if(m.type()==='error'&&!/404|ERR_/.test(m.text())){LOG.push(m.text());save();}});page.on('pageerror',e=>{LOG.push('ERR '+e.message.slice(0,300));save();});let kk=0;const shot0=n=>page.screenshot({path:`out/${String(++kk).padStart(2,'0')}-${n}.jpg`,type:'jpeg',quality:82,timeout:200000});
 await build();await page.setViewportSize({width:VW,height:VH});await page.goto('http://localhost:8099/local-play.html?sandbox=battle',{waitUntil:'domcontentloaded'});
 const {mxy,F,nudge,W,read,say,shot,check,until,st,face,key,click,done}=tools(page,shot0);
 await page.waitForFunction(()=>window.__engine?.game?.started&&window.__engine.game.state.units.length>50,null,{timeout:300000});await read(()=>{const e=window.__engine;e.setQuality('low');e.chooseDrawDistance?.('near');});await W(6000);
 await key('KeyY');await until(()=>!!window.__engine.fighterView,90000);await W(2500);let a=await st();await check('Y enters one of the people',!!a.v,JSON.stringify(a.v).slice(0,200));await check('the mouse is held',a.lock);await say('fps '+a.fps);await shot('spear-rest');
 const others=await read(()=>{const o={};for(const u of window.__engine.game.state.units)if(u.team===0)o[u.order]=(o[u.order]||0)+1;return JSON.stringify(o);});await check('entering orders nobody about',!/move/.test(others),others);
 await nudge(1,0);await say('after nudge '+JSON.stringify(await read(()=>window.__engine.firstPerson.body)));const y0=(await st()).yaw;await nudge(140,0);await F(3);const y1=await st();await check('mouse right turns right',y1.yaw<y0-.1,(y1.yaw-y0).toFixed(2));
 a=await st();await key('KeyW',2500);let b=await st();const walk=Math.hypot(b.x-a.x,b.z-a.z)/(b.t-a.t);await check('W walks',walk>1,walk.toFixed(2)+' m/s of the game');
 a=await st();await page.keyboard.down('ShiftLeft');await key('KeyW',90000);await page.keyboard.up('ShiftLeft');b=await st();const run=Math.hypot(b.x-a.x,b.z-a.z)/(b.t-a.t);await check('Shift runs and costs breath',run>walk*1.2&&b.v.breath<a.v.breath,`${run.toFixed(2)} m/s, breath ${a.v.breath.toFixed(2)} to ${b.v.breath.toFixed(2)}`);
 let top=0;await key('Space');for(let i=0;i<14;i++){top=Math.max(top,(await st()).lift);await W(50);}await check('Space leaps',top>.2,top.toFixed(2));
 await W(800);await key('KeyC');await F(12);await W(900);b=await st();await check('C goes low',b.v.crouch&&b.cam[1]-b.y<1.3,(b.cam[1]-b.y).toFixed(2));await key('KeyC');await W(600);
 await click('left',30);await W(60);await shot('swing-air');await page.mouse.down({button:'left'});await W(1500);await shot('wound-up');await page.mouse.up({button:'left'});await W(60);await shot('thrust');
 await page.mouse.down({button:'right'});await W(900);b=await st();await check('right button guards',b.v.guard);await shot('guard');await page.mouse.up({button:'right'});await W(400);
 await key('KeyF');await F(6);await W(1200);b=await st();await check('F looks over the shoulder',b.v.shoulder&&Math.hypot(b.cam[0]-b.x,b.cam[2]-b.z)>1.5,Math.hypot(b.cam[0]-b.x,b.cam[2]-b.z).toFixed(2));await shot('shoulder');await key('KeyF');await W(600);
 await page.keyboard.down('KeyQ');await W(300);await F(2);await page.mouse.move(mxy().x+70,mxy().y-30);await F(3);await shot('wheel');const pick=(await st()).v.wheel;await page.keyboard.up('KeyQ');await W(500);b=await st();await check('Q wheel gives an order',pick?.pick>=0,JSON.stringify(pick)+' '+b.v.order);
 await key('KeyR');await W(900);b=await st();await check('R puts away',!b.v.out);await shot('away');await key('KeyR');await W(600);
 // to the enemy, by mouse and W
 const foe=e=>{const u=e.walk.band?.leader;if(!u)return null;let b=null,d=1e9;for(const f of e.game.state.units)if(f.team&&f.hp>0&&!f.rout){const q=Math.hypot(f.x-u.x,f.z-u.z);if(q<d){d=q;b=f;}}return b&&{x:b.x,y:b.y+1,z:b.z};};
 await page.setViewportSize({width:400,height:226});const big=async()=>{await page.setViewportSize({width:VW,height:VH});await F(2);};
 for(let i=0;i<90;i++){const d=await face(foe,null,.15,90000);if(!d||d.d<2.6)break;if(d.d<16){await page.keyboard.down('KeyW');await F(Math.max(1,Math.min(6,Math.round((d.d-2)/.7))));await page.keyboard.up('KeyW');}else await F(5);}
 const m0=await face(foe,null,.1,90000);await say('at the enemy '+JSON.stringify(m0));await shot('enemy');let hits=0;for(let i=0;i<30&&!hits;i++){const d=await face(foe,null,.2,90000);if(d&&d.d>2.6){await page.keyboard.down('KeyW');await F(1);await page.keyboard.up('KeyW');}await click('left',60);const r=await st();if(!r.v){await say('fell');break;}if(/hit|Hit|Down/.test(r.v.hit)){hits++;await say(r.v.hit);await big();await shot('hit');}else await F(2);}await big();await check('a click hits a real foe',hits>0);
 await shot('melee');await key('KeyY');await W(1500);await check('Y goes back above',await read(()=>!window.__engine.firstPerson.active));await shot('above');await done();
};
