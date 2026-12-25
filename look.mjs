// The page as built, driven by real keys and mouse. The game is read, never told.
import {execSync,spawn} from 'node:child_process';
const PART=process.env.PART||'battle';
const build=async()=>{execSync('npx vite build -c vite.local.config.mjs',{stdio:'inherit',env:{...process.env,HW_LOCAL_STATIC:'/tmp/built'}});spawn('npx',['vite','preview','-c','vite.local.config.mjs','--outDir','/tmp/built','--port','8099'],{stdio:'ignore',detached:true}).unref();for(let i=0;i<40;i++){try{const r=await fetch('http://localhost:8099/local-play.html');if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,1000));}throw new Error('no preview');};
const tools=(page,shot0)=>{
 const W=ms=>page.waitForTimeout(ms),read=(f,a)=>page.evaluate(f,a),say=t=>page.evaluate(x=>console.error(x),String(t).slice(0,290)),fail=[];
 const shot=async n=>{await read(()=>{const e=window.__engine;e.view.renderer.setAnimationLoop(null);});await W(400);try{await shot0(n);}finally{await read(()=>{const e=window.__engine;e.last=performance.now();e.view.renderer.setAnimationLoop(t=>e.frame(t));});}await W(200);};
 const check=async(name,ok,more='')=>{await say((ok?'OK   ':'FAIL ')+name+' '+more);if(!ok)fail.push(name);};
 const until=async(f,ms=60000,a)=>{const t=Date.now();while(Date.now()-t<ms){if(await read(f,a))return true;await W(150);}return false;};
 const st=()=>read(()=>{const e=window.__engine,v=e.fighterView,b=e.firstPerson.body,h=e.walk.hand;return{v:v&&{...v,places:v.places.length,seen:v.seen&&{deed:v.seen.deed,word:v.seen.word,can:v.seen.can}},x:b.x,z:b.z,y:b.y,yaw:b.yaw,pitch:b.pitch,lock:document.pointerLockElement===e.canvas,lift:h?.lift??0,cam:e.view.camera.position.toArray(),t:e.game.state.time,fps:e.fps};});
 // turn the head with the mouse until the eye faces a point: small real movements, as a hand makes them
 let mx=480,my=270;const nudge=async(dx,dy)=>{mx+=dx;my+=dy;if(mx<60||mx>900||my<60||my>480){/* the pointer is locked: put it back in the middle without a movement event is impossible, so walk it back in the other axis */}await page.mouse.move(mx,my);};
 const face=async(f,a,tol=.05,ms=60000)=>{const t=Date.now();while(Date.now()-t<ms){const d=await read(([src,a])=>{const e=window.__engine,b=e.firstPerson.body,p=(0,eval)('('+src+')')(e,a);if(!p)return null;const eye=e.view.camera.position,dx=p.x-b.x,dz=p.z-b.z,yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(p.y-(b.y+1.6),Math.hypot(dx,dz));let q=yaw-b.yaw;q-=Math.PI*2*Math.floor((q+Math.PI)/(Math.PI*2));return{yaw:q,pitch:pitch-b.pitch,d:Math.hypot(dx,dz)};},[f.toString(),a]);if(!d)return null;if(Math.abs(d.yaw)<tol&&Math.abs(d.pitch)<tol)return d;await nudge(Math.max(-160,Math.min(160,-d.yaw/.0022*.9)),Math.max(-120,Math.min(120,-d.pitch/.0022*.9)));await W(90);}return undefined;};
 const key=async(k,ms=0)=>{if(!ms)return page.keyboard.press(k);await page.keyboard.down(k);await W(ms);await page.keyboard.up(k);};
 const click=async(b='left',ms=40)=>{await page.mouse.down({button:b});await W(ms);await page.mouse.up({button:b});};
 return{W,read,say,shot,check,until,st,face,key,click,fail,done:()=>say(fail.length?'RESULT FAILED: '+fail.join(' | '):'RESULT ALL OK')};
};
export default async(page,shot0)=>{
 await build();await page.setViewportSize({width:960,height:540});await page.goto('http://localhost:8099/local-play.html?sandbox=battle',{waitUntil:'domcontentloaded'});
 const {W,read,say,shot,check,until,st,face,key,click,done}=tools(page,shot0);
 await page.waitForFunction(()=>window.__engine?.game?.started&&window.__engine.game.state.units.length>50,null,{timeout:300000});await read(()=>window.__engine.setQuality('low'));await W(6000);
 await key('KeyY');await until(()=>!!window.__engine.fighterView,20000);await W(2500);let a=await st();await check('Y enters one of the people',!!a.v,JSON.stringify(a.v).slice(0,200));await check('the mouse is held',a.lock);await say('fps '+a.fps);await shot('spear-rest');
 const others=await read(()=>{const o={};for(const u of window.__engine.game.state.units)if(u.team===0)o[u.order]=(o[u.order]||0)+1;return JSON.stringify(o);});await check('entering orders nobody about',!/move/.test(others),others);
 await page.mouse.move(480,270);await W(300);const y0=(await st()).yaw;await page.mouse.move(620,270,{steps:4});await W(500);const y1=await st();await check('mouse right turns right',y1.yaw<y0-.1,(y1.yaw-y0).toFixed(2));
 a=await st();await key('KeyW',2500);let b=await st();const walk=Math.hypot(b.x-a.x,b.z-a.z)/(b.t-a.t);await check('W walks',walk>1,walk.toFixed(2)+' m/s of the game');
 a=await st();await page.keyboard.down('ShiftLeft');await key('KeyW',3000);await page.keyboard.up('ShiftLeft');b=await st();const run=Math.hypot(b.x-a.x,b.z-a.z)/(b.t-a.t);await check('Shift runs and costs breath',run>walk*1.2&&b.v.breath<a.v.breath,`${run.toFixed(2)} m/s, breath ${a.v.breath.toFixed(2)} to ${b.v.breath.toFixed(2)}`);
 let top=0;await key('Space');for(let i=0;i<14;i++){top=Math.max(top,(await st()).lift);await W(50);}await check('Space leaps',top>.2,top.toFixed(2));
 await W(800);await key('KeyC');await W(900);b=await st();await check('C goes low',b.v.crouch&&b.cam[1]-b.y<1.3,(b.cam[1]-b.y).toFixed(2));await key('KeyC');await W(600);
 await click('left',30);await W(60);await shot('swing-air');await page.mouse.down({button:'left'});await W(1500);await shot('wound-up');await page.mouse.up({button:'left'});await W(60);await shot('thrust');
 await page.mouse.down({button:'right'});await W(900);b=await st();await check('right button guards',b.v.guard);await shot('guard');await page.mouse.up({button:'right'});await W(400);
 await key('KeyF');await W(1500);b=await st();await check('F looks over the shoulder',b.v.shoulder&&Math.hypot(b.cam[0]-b.x,b.cam[2]-b.z)>1.5,Math.hypot(b.cam[0]-b.x,b.cam[2]-b.z).toFixed(2));await shot('shoulder');await key('KeyF');await W(600);
 await page.keyboard.down('KeyQ');await W(300);await page.mouse.move(620,190,{steps:4});await W(500);await shot('wheel');const pick=(await st()).v.wheel;await page.keyboard.up('KeyQ');await W(500);b=await st();await check('Q wheel gives an order',pick?.pick>=0,JSON.stringify(pick)+' '+b.v.order);
 await key('KeyR');await W(900);b=await st();await check('R puts away',!b.v.out);await shot('away');await key('KeyR');await W(600);
 // to the enemy, by mouse and W
 const foe=e=>{const u=e.walk.band?.leader;if(!u)return null;let b=null,d=1e9;for(const f of e.game.state.units)if(f.team&&f.hp>0&&!f.rout){const q=Math.hypot(f.x-u.x,f.z-u.z);if(q<d){d=q;b=f;}}return b&&{x:b.x,y:b.y+1,z:b.z};};
 for(let i=0;i<60;i++){const d=await face(foe,null,.12,8000);if(!d)break;if(d.d<3)break;await key('KeyW',Math.min(1500,Math.max(200,(d.d-2.4)*250)));}
 const m0=await face(foe,null,.08,8000);await say('at the enemy '+JSON.stringify(m0));await shot('enemy');let hits=0;for(let i=0;i<14&&!hits;i++){await face(foe,null,.12,3000);await click('left',60);const r=await st();if(!r.v)break;if(/Hit|Down/.test(r.v.hit)){hits++;await shot('hit');}else await W(250);}await check('a click hits a real foe',hits>0);
 await shot('melee');await key('KeyY');await W(1500);await check('Y goes back above',await read(()=>!window.__engine.firstPerson.active));await shot('above');await done();
};
