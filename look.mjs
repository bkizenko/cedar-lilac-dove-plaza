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
 await build();await page.setViewportSize({width:960,height:540});await page.goto('http://localhost:8099/local-play.html?quick=1',{waitUntil:'domcontentloaded'});
 const {W,read,say,shot,check,until,st,face,key,click,done}=tools(page,shot0);
 await page.waitForFunction(()=>window.__engine?.game?.started,null,{timeout:300000});await read(()=>window.__engine.setQuality('low'));await W(5000);await shot('start');
 if(await read(()=>window.__engine.game.awaitingStart)){await key('Enter');await W(4000);}
 await say(JSON.stringify(await read(()=>{const g=window.__engine.game;return{awaiting:g.awaitingStart,founding:g.state.founding,units:g.state.units.filter(u=>u.team===0).length,paused:g.state.paused,title:!!window.__engine.titleOpen};})));
 await page.locator('canvas').first().click({position:{x:480,y:200},force:true});await W(600);
 await key('KeyY');await until(()=>window.__engine.firstPerson.active,15000);await W(3000);let a=await st();await check('Y enters a villager',!!a.v,JSON.stringify(a.v).slice(0,250));await shot('villager');if(!a.v)return done();
 const others=()=>read(()=>window.__engine.game.state.units.filter(u=>u.team===0&&u!==window.__engine.walk.band?.leader).map(u=>u.id+u.order).join());const o0=await others();
 const node=(e,k)=>{const u=e.walk.band?.leader;if(!u)return null;const g=e.game;let b=null,d=1e9;for(const t of g.state[k])if(t.amount>=1&&g.exploredAt(t.x,t.z)&&g.walkable(t.x+1.5,t.z)){const q=Math.hypot(t.x-u.x,t.z-u.z);if(q<d){d=q;b=t;}}return b&&{x:b.x,y:b.y+1,z:b.z};};
 const go=async(k,near)=>{for(let i=0;i<50;i++){const d=await face(node,k,.12,9000);if(!d||d.d<near)return d;await key('KeyW',Math.min(1500,Math.max(150,(d.d-near)*230)));}};
 const d=await go('trees',2);await W(500);await face(node,'trees',.06,6000);await W(400);a=await st();await check('the tree is named',a.v.seen?.deed==='chop',JSON.stringify([d,a.v.seen]));await shot('tree');
 await key('KeyE');await W(1500);a=await st();await check('E begins to chop',a.v.working,JSON.stringify(a.v.seen));await shot('chopping');await until(()=>!window.__engine.fighterView?.working,90000);a=await st();await check('it ends with arms full',!!a.v?.load,a.v?.load);await shot('full');
 const store=e=>{const u=e.walk.band?.leader,g=e.game;let b=null,d=1e9;for(const o of g.state.buildings)if(o.team===0&&o.hp>0&&['townhall','warehouse','cornerstone'].includes(o.type)&&o.build>=1){const q=Math.hypot(o.x-u.x,o.z-u.z);if(q<d){d=q;b=o;}}return b&&{x:b.x,y:b.y+1.4,z:b.z,w:b.w};};
 if(await read(src=>!!(0,eval)('('+src+')')(window.__engine),store.toString())){for(let i=0;i<60;i++){const d=await face(store,null,.12,9000);a=await st();if(!d||a.v?.seen?.deed==='store')break;await key('KeyW',Math.min(1500,Math.max(200,(d.d-4)*230)));}await check('a store takes the load',a.v?.seen?.deed==='store',JSON.stringify(a.v?.seen));await shot('store');await key('KeyE');await until(()=>!window.__engine.fighterView?.load,20000);a=await st();await check('the load is put down',!a.v?.load&&!!a.v);}
 else await say('no finished store in this world yet');
 await key('KeyF');await W(1500);await shot('shoulder');await page.keyboard.down('KeyW');await W(1500);await shot('shoulder-walk');await page.keyboard.up('KeyW');
 const id=await read(()=>window.__engine.walk.band?.leader.id);await key('KeyY');await W(6000);const after=await read(id=>{const u=window.__engine.game.state.units.find(u=>u.id===id);return{order:u.order,why:u.workReason,job:u.job,lock:u.jobLock};},id);await check('left alone, back to their own life',after.why!=='You'&&after.order!=='hold',JSON.stringify(after));await shot('above');await done();
};
