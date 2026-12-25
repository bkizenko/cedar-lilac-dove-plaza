// The page as built, driven by real keys and mouse. The game is read, never told.
import {execSync,spawn} from 'node:child_process';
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
export default async(page,shot0)=>{
 await build();await page.setViewportSize({width:1280,height:720});
 await page.route('**/outer.html',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><iframe sandbox="allow-scripts allow-same-origin" style="border:0;width:100vw;height:100vh" src="http://localhost:8099/local-play.html?sandbox=battle"></iframe>'}));
 await page.goto('http://localhost:8099/outer.html');await page.waitForTimeout(4000);const f=page.frames().find(f=>/sandbox=battle/.test(f.url()));
 const say=t=>f.evaluate(x=>console.error(x),String(t).slice(0,290)),F=n=>f.evaluate(n=>new Promise(r=>{let k=0;const g=()=>++k>n?r():requestAnimationFrame(g);requestAnimationFrame(g);}),n);
 const shot=async n=>{await f.evaluate(()=>window.__engine.view.renderer.setAnimationLoop(null));await shot0(n);await f.evaluate(()=>{const e=window.__engine;e.last=performance.now();e.view.renderer.setAnimationLoop(t=>e.frame(t));});};
 await f.waitForFunction(()=>window.__engine?.game?.started&&window.__engine.game.state.units.length>50,null,{timeout:300000});await f.evaluate(()=>window.__engine.setQuality('low'));await F(6);
 await shot('field');await f.locator('button[aria-label="Walk"]').click();await F(5);const st=()=>f.evaluate(()=>{const e=window.__engine;return{in:!!e.fighterView,lock:!!document.pointerLockElement,refused:e.fpRefused,wanted:e.mouseWanted,yaw:e.firstPerson.body.yaw,swing:e.fighterView?.swing};});
 let a=await st();await say((a.in&&a.refused&&!a.lock?'OK   ':'FAIL ')+'the Walk button enters, the mouse is refused '+JSON.stringify(a));
 await page.mouse.move(640,360);await F(2);a=await st();await page.mouse.move(760,360);await F(3);let b=await st();await say((b.yaw<a.yaw-.15?'OK   ':'FAIL ')+'moving turns '+(b.yaw-a.yaw).toFixed(2));
 await page.mouse.down();await page.mouse.move(900,360,{steps:3});await F(2);await page.mouse.up();await F(2);const c=await st();await say((c.yaw<b.yaw-.15?'OK   ':'FAIL ')+'dragging turns '+(c.yaw-b.yaw).toFixed(2));
 await page.mouse.move(1270,360);await F(2);const d=await st();await F(8);const g=await st();await say((g.yaw!==d.yaw?'OK   ':'FAIL ')+'the rim goes on turning '+(g.yaw-d.yaw).toFixed(2));await page.mouse.move(640,360);await F(2);
 await page.mouse.down();await page.mouse.up();await F(3);const h=await st();await say((h.swing<20?'OK   ':'FAIL ')+'a click strikes '+h.swing);await shot('in-a-frame');
};
