export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>console.log('EV '+String(e).slice(0,400)));
 await ev(()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];for(let e=c;e&&e!==document.body;e=e.parentElement)for(const s of e.parentElement.children)if(s!==e&&!s.contains(c))s.style.visibility='hidden';});
 await ev(async()=>{const e=window.__engine,g=e.game,s=g.state;s.encounter=undefined;s.raidT=1e9;s.weather='clear';s.weatherT=1e5;const {applyEngineCommand}=await import('/src/game/engineDispatch.ts');applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});
  window.__run=ms=>{const end=performance.now()+ms;while(performance.now()<end){s.paused=false;if(s.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});for(let i=0;i<20;i++)g.step(1/30);}s.paused=true;};
  window.__cam=(x,z,d,p,y)=>{const v=e.view;v.look.set(x,g.height(x,z)+.9,z);v.dist=d;v.pitch=p;v.yaw=y;v.updateCamera(0);};});
 for(let k=0;k<12;k++)await ev(()=>window.__run(9000));
 await ev(()=>{const g=window.__engine.game;while(g.isNight())g.step(1/2);let n=0;while(n++<2000&&!g.isNight()){g.step(1/2);const t=(g.state.time/ (g.dayLength??96))%1;if(document.body.dataset.x||n>40)break;}});
 const note=await ev(()=>{const g=window.__engine.game,s=g.state,us=s.units.filter(u=>u.team===0&&u.hp>0),still=u=>Math.hypot(u.vx,u.vz)<.2,by={};for(const u of us){const k=(u.order+(still(u)?' still ':' go ')+(u.node?.kind??u.node?.type??'')+' '+(u.workReason??'')).slice(0,60);by[k]=(by[k]??0)+1;}const pick=f=>{const u=us.find(f);return u?u.id:null;};window.__pick=[pick(u=>u.order==='gather'&&still(u)&&u.node?.kind==='tree'),pick(u=>u.order==='gather'&&still(u)&&u.node&&u.node.kind!=='tree'),pick(u=>u.order==='build'&&still(u)),pick(u=>u.carry>4&&!still(u)),pick(u=>(s.production?.projects??[]).some(p=>p.actorId===u.id&&p.phase==='working'))];return JSON.stringify({by,pick:window.__pick});});
 await page.evaluate(n=>console.error('JOBS '+n),note);
 const names=['chop','gather','build','carry','craft'];
 for(let i=0;i<5;i++)for(let k=0;k<3;k++){const ok=await ev(([i])=>{const g=window.__engine.game,u=g.state.units.find(u=>u.id===window.__pick[i]);if(!u)return false;g.state.paused=false;for(let j=0;j<9;j++)g.step(1/30);g.state.paused=true;window.__cam(u.x,u.z,7.5,.28,u.facing+1.2);return true;},[i]);if(!ok)break;await page.waitForTimeout(1800);await shot(names[i]+k);}
 await ev(()=>{const g=window.__engine.game,u=g.state.units.filter(u=>u.team===0&&u.hp>0),x=u.reduce((n,p)=>n+p.x,0)/u.length,z=u.reduce((n,p)=>n+p.z,0)/u.length;window.__cam(x,z,30,.5,.4);});await page.waitForTimeout(2500);await shot('village30');
 await ev(()=>{const v=window.__engine.view;v.dist=58;v.updateCamera(0);});await page.waitForTimeout(2500);await shot('village58');
 const c=await ev(()=>JSON.stringify(window.__engine.view.people?.layer?.stats??null));await page.evaluate(s=>console.error('STATS '+s),c);
};
