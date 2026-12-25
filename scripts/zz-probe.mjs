/** How deadly is violence? One set-up village with Auto on, one raid of each fighting clan or one rival war; counts who died, who was struck down and lived, who was taken, and how long mending takes.
 *  node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/violence.mjs raid|war|host people[,people] [rival adults=40] [seeds=1] */
import {warField,resolve} from './war-path.mjs';
import {mulberry32} from '../src/game/rng.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {launchFrontierRaid,RAIDER_CLANS,raidingClan} from '../src/game/frontierRaids.ts';
import {ensureFireState} from '../src/game/forces/fire.ts';
import {ensureInjuriesState} from '../src/game/injuries.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {deathCauseOf} from '../src/game/deathCause.ts';
import {isDependent} from '../src/game/settlement.ts';
const [kind='raid',sizes='60',rival='40',seeds='1',only='0,1,3']=process.argv.slice(2);
function village(P,seed,R){
 const guard=Math.round(P*.08),host=kind!=='raid'?Math.round(R*.4):0,{g,hall}=warField({from:1,to:0,host,guard,folk:P-guard-1,seed}),s=g.state;
 enableCombatDoctrine(g);ensureFireState(s);s.raidWar=1;ensureInjuriesState(s);s.conflict='balanced';s.autoWorkEnabled=true;s.fullAutonomy=true;s.raidT=1e9;s.weather='clear';
 for(const u of s.units)delete u.maturesAt;const extra=(t,n)=>{const h=s.buildings.find(b=>b.team===t&&b.type==='townhall');for(let i=0;i<n;i++){const a=i*2.4,d=24+i*1.1,x=h.x+Math.cos(a)*d,z=h.z+Math.sin(a)*d,b=g.makeBld('house',x,z,t);if(s.buildings.some(o=>Math.hypot(o.x-x,o.z-z)<8))continue;b.build=1;b.hp=b.maxHp;s.buildings.push(b);}};
 extra(0,Math.ceil(P/6));if(kind!=='raid'){extra(1,Math.ceil(R/6));const h=s.buildings.find(b=>b.team===1);for(let i=0;i<R-host-8;i++)g.spawnUnit('worker',h.x-8+i%9*2,h.z+16+Math.floor(i/9)*2,1);}
 for(const u of s.units)delete u.maturesAt;s.walkDirty=true;g.rebuildWalk();return{g,hall};
}
const median=l=>l.length?Math.round(l.sort((a,b)=>a-b)[l.length>>1]):null;
function watch(g,foe,seconds,done){
 const s=g.state,known=new Map(s.units.map(u=>[u.id,u])),dead={0:0,foe:0},how={},downs={0:0,foe:0},downAt=new Map(),mend=[],took=new Set(),fires=new Set(),times=new Map(),t0=s.time;let over=0;const homes=s.buildings.filter(b=>b.team===0).length;
 const loot0=s.units.filter(u=>u.team===foe).reduce((n,u)=>n+u.carry,0);let loot=0;const side=u=>(u.prisoner?.originTeam??u.team)===0?0:(u.prisoner?.originTeam??u.team)===foe?'foe':undefined,was=new Map();
 while(g.state.time-t0<seconds){
  if(g.state.encounter)answerEncounter(g,'observe');g.state.paused=false;g.state.raidT=1e9;g.step(.25);const now=new Set();
  for(const u of g.state.units){now.add(u.id);known.set(u.id,u);const k=side(u);if(k===undefined)continue;const p=u.hp/u.maxHp,q=was.get(u.id)??p;was.set(u.id,p);
   if(u.hp>0&&p<=.16&&q>.16){downs[k]++;times.set(u.id,(times.get(u.id)||0)+1);if(k===0)downAt.set(u.id,g.state.time);}
   if(downAt.has(u.id)&&p>=.9){mend.push(g.state.time-downAt.get(u.id));downAt.delete(u.id);}
   if(u.prisoner&&u.hp>0)took.add(u.id);if(u.team===foe&&u.carry>0)loot=Math.max(loot,g.state.units.filter(v=>v.team===foe&&v.seaRaid).reduce((n,v)=>n+v.carry,0));}
  for(const [id,u] of known)if((!now.has(id)||u.hp<=0)&&!u.__gone){u.__gone=true;if(u.hp<=0){const k=side(u);if(k===undefined)continue;dead[k]++;let c='?';try{c=deathCauseOf(u);}catch{}if(k===0)how[c]=(how[c]||0)+1;}}
  for(const f of g.state.fires.burning)fires.add(f.bid);
  if(done()){over+=.25;if(over>(kind==='raid'?20:30)&&!downAt.size||over>(process.env.MEND?700:60))break;}
 }
 return{died:dead[0],how,down:downs[0],taken:took.size,again:[...times.values()].filter(n=>n>1).length,mendMedian:median(mend),notMended:downAt.size,foeDied:dead.foe,foeDown:downs.foe,loot,fires:fires.size,lost:homes-g.state.buildings.filter(b=>b.team===0&&b.hp>0).length,secs:Math.round(g.state.time-t0),errors:g.simulationErrors.length,hall:g.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&b.hp>0)};
}
for(const P of sizes.split(',').map(Number))for(let q=1;q<=Number(seeds);q++){
 if(kind==='raid')for(const clan of only.split(',').map(Number)){
  Math.random=mulberry32(q*31+clan);const {g}=village(P,q,0),s=g.state;s.units=s.units.filter(u=>u.team===0);s.buildings=s.buildings.filter(b=>b.team===0);s.time=6000;g.vision.fill(0);
  s.raidWave=4;while(raidingClan(s.seed,s.raidWave+1,1)!==clan)s.raidWave++;
  if(!launchFrontierRaid(g)){console.log(P,RAIDER_CLANS[clan].name,'no raid');continue;}
  const band=s.units.filter(u=>u.frontierArrival),st=s.units.filter(u=>u.team===0&&u.hp>0).length;const log=new Map(),t0=s.time;let first;const step=g.step.bind(g);const hit=g.applyCombatDamage.bind(g),felled=new Map();g.applyCombatDamage=(t,x,d,sid,si)=>{const h=x.hp/x.maxHp,ro=x.rout?'running ':x.withdraw?'withdrawing ':'',wr=x.workReason,o=x.order;hit(t,x,d,sid,si);if(x.kind==='unit'&&x.team===0){if(h>.16&&x.hp/x.maxHp<=.16)felled.set(x.id,s.time);if(x.hp<=0&&h>0){const by=s.units.find(u=>u.id===sid),f=felled.get(x.id);const k='dead '+(f!==undefined&&f<s.time?'again after fall ':'')+ro+(x.militia?'armed ':'plain ')+'hp'+Math.ceil(h*5)/5+' by '+(by?(by.range>=8?'bow':by.type)+(Math.hypot(by.x-x.x,by.z-x.z)>5?' far':''):'?');log.set(k,(log.get(k)??0)+1);const q='order '+o+' '+(wr??'').slice(0,28);log.set(q,(log.get(q)??0)+1);}}};g.step=d=>{const was=new Map(band.map(u=>[u.id,[u.hp/u.maxHp,u.seaRaid?.phase,u.rout?1:0]]));step(d);for(const u of band){const [h,p,ro]=was.get(u.id),n=u.hp/u.maxHp;if(h>.16&&n<=.16){const k="down in "+(p==="retreat"?(ro?"rout":"retreat"):"fight");log.set(k,(log.get(k)??0)+1);first??=s.time;}if(p==="raid"&&u.seaRaid?.phase==="retreat"){const k="left: "+(u.seaRaid.plan?.reason??"?").replace(/\d+/g,"n");log.set(k,(log.get(k)??0)+1);const kk="lefthp "+Math.round(n*4)/4;log.set(kk,(log.get(kk)??0)+1);}}};const r=watch(g,3,1500,()=>!g.state.units.some(u=>u.team===3&&u.hp>0));console.log(JSON.stringify(Object.fromEntries(log)),band[0].seaRaid?.plan?.intent??"",band.length);
  console.log(JSON.stringify({kind,P,clan:RAIDER_CLANS[clan].name,sent:band.length,...r}));
 }else if(kind==='host'){
  // A rival host is already on its way, 60 m out, sent for one goal; no diplomacy, no scouting.
  Math.random=mulberry32(q*31);const R=Number(rival),{g,hall}=village(P,q,R),s=g.state;s.time=6000;g.vision.fill(2);g.makeHostile(1);g.step(.25);const goal=only.length>3&&!only.includes(',')?only:'conquer';
  const army=s.units.filter(u=>u.team===1&&u.type==='spearman'&&u.militia);army.forEach((u,i)=>{u.x=hall.x-58-(i%4)*2;u.z=hall.z+Math.floor(i/4)*2-6;u.y=4;g.interruptMission(u);u.townGoal=goal;u.pillage=0;u.returnAfterCombat=true;u.order='attackmove';u.tx=hall.x;u.tz=hall.z;u.attackDestination={x:hall.x,z:hall.z};});
  const ids=new Set(army.map(u=>u.id)),r=watch(g,1,process.env.MEND?1200:360,()=>!g.state.units.some(u=>ids.has(u.id)&&u.hp>0&&u.team===1&&Math.hypot(u.x-hall.x,u.z-hall.z)<80));
  console.log(JSON.stringify({kind,P,R,goal,army:army.length,...r,ours:g.state.buildings.find(b=>b.id===hall.id)?.team===0,left:g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner).length}));
 }else{
  Math.random=mulberry32(q*31);const R=Number(rival),{g}=village(P,q,R),s=g.state;for(const t of s.tribes)if(t){t.compactUntil=0;t.peaceTerm=undefined;}s.societyRelations?.forEach(r=>{r.peaceUntil=0;});s.time=6000;g.makeHostile(1);resolve(g,1,0);let c;
  const r=watch(g,1,2600,()=>{const t=g.state.strategy?.teams[1];if(t&&t.steps[0]?.v!=='take')resolve(g,1,0);c=g.state.rivalInvasion?.campaigns.filter(c=>c.team===1).at(-1)??c;const over=!!c&&['won','withdrawn','appeased'].includes(c.phase);
   // Peace may be made before anyone marches. This run is about the war, so the quarrel goes on until a host has gone out or the scout found the town too strong.
   if(over&&!c.initialArmy&&!/strong defenses/.test(c.outcome??'')&&g.state.time<7500){const S=g.state;for(const t of S.tribes)if(t){t.compactUntil=0;t.peaceTerm=undefined;t.peaceOffer=undefined;}S.societyRelations?.forEach(r=>{r.peaceUntil=0;});if(S.rivalInvasion)S.rivalInvasion.cooldown={};g.makeHostile(1);return false;}
   return over;});
  console.log(JSON.stringify({kind,P,R,phase:c?.phase,why:c?.outcome,army:c?.initialArmy,survey:c?.survey?.power,...r,left:g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner).length}));
 }
}
