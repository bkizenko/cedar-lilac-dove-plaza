// FAM13 probe: labour split, farm-job walk vs work, throughput. usage: node --import ./scripts/game-loader.mjs scripts/fam13-measure.mjs <save> <endT> [window]
import fs from 'node:fs';import {decodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';import {calendar} from '../src/game/settlement.ts';
let __clk=0;performance.now=()=>(__clk+=.002);
const [,,file,endArg,winArg]=process.argv,endT=Number(endArg),win=Number(winArg||300);
let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=decodeGame(JSON.parse(fs.readFileSync(file,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);s=(s+Math.floor(g.state.time))>>>0;
const adults=()=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='child'&&(u.ageT===undefined||true));
const isFarm=n=>n&&n.type==='farm';
const st=new Map(); // per unit: {node,start,pos,path,arrived,tArrive,tStart,workT}
const W={n:0,jobs:{},orders:{},farmWalk:0,farmWork:0,farmIdleNear:0,jobsDone:[],prePhase:{}};
let wEnd=(Math.floor(g.state.time/win)+1)*win,acc;const reset=()=>acc={samples:0,job:{},farmOrder:{},walk:0,work:0,jobs:[],farmers:0,idleAdults:0,farmFields:new Map(),t0:g.state.time};reset();
const finishJob=(u,r,t)=>{if(r.node&&isFarm(r.node)&&r.nodeFarm)acc.jobs.push({straight:r.straight,path:r.path,walkT:(r.tArrive??t)-r.tStart,workT:r.tArrive!==undefined?t-r.tArrive:0,arrived:r.tArrive!==undefined,toHome:r.toStore,phase:r.phase});};
const hearths=()=>g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)&&(b.type==='warehouse'||b.type==='hearth'||b.type==='hall'||b.type==='storehouse'));
const dt=.34;let t0=Date.now();
console.log('t phase | adults foodJ(farmGather/ret/other) woodJ stoneJ otherJ idle | farmers/avgField | jobs arrived avgStraight avgPath detour avgWalkT avgWorkT walk% | fieldsAvail sownOrHarvested');
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(dt);
 const t=g.state.time,ad=adults();acc.samples++;
 for(const u of ad){const key=(u.job||'none');acc.job[key]=(acc.job[key]||0)+1;
  const n=u.node;let r=st.get(u.id);
  const nf=isFarm(n)&&u.job==='food';
  if(!r||r.node!==n){if(r)finishJob(u,r,t);
    if(nf){const hs=hearths();let best=1e9;for(const h of hs)best=Math.min(best,Math.hypot(h.x-n.x,h.z-n.z));r={node:n,nodeFarm:true,tStart:t,pos:[u.x,u.z],straight:Math.hypot(n.x-u.x,n.z-u.z),path:0,tArrive:undefined,toStore:best,phase:calendar(g).phase};}
    else r={node:n,nodeFarm:false};st.set(u.id,r);}
  if(r.nodeFarm){r.path+=Math.hypot(u.x-r.pos[0],u.z-r.pos[1]);r.pos=[u.x,u.z];
    const d=Math.hypot(n.x-u.x,n.z-u.z);const near=d<(n.r||6)+2||(g.interactionSpot&&false);
    const working=u.order==='gather'&&(u.workReason||'').match(/Sowing|Tending|Harvest/)&&d<12;
    if(working&&r.tArrive===undefined)r.tArrive=t;
    if(working)acc.work+=dt;else acc.walk+=dt;
    acc.farmOrder[u.order]=(acc.farmOrder[u.order]||0)+1;acc.farmers++;}
  else if(u.job==='food'){acc.farmOrder['nonfarm:'+u.order]=(acc.farmOrder['nonfarm:'+u.order]||0)+1;}
  if(!u.job&&(u.order==='idle'))acc.idleAdults++;}
 if(g.state.time>=wEnd){const J=acc.jobs.filter(j=>j.arrived),av=(a,f)=>a.length?(a.reduce((x,j)=>x+f(j),0)/a.length):0;
  const f=x=>x.toFixed(1),n=acc.samples,A=k=>((acc.job[k]||0)/n).toFixed(1);
  const farmAvail=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0&&g.finished(b));
  console.log(`${Math.round(t)} ph${calendar(g).phase} | ${(ad.length)} food=${A('food')} (farmers ${(acc.farmers/n).toFixed(1)}) wood=${A('wood')} stone=${A('stone')} none=${A('none')} idle=${(acc.idleAdults/n).toFixed(1)} | jobs=${acc.jobs.length} arrived=${J.length} straight=${f(av(J,j=>j.straight))} path=${f(av(J,j=>j.path))} detour=${f(av(J,j=>j.path)/Math.max(1,av(J,j=>j.straight)))} walkT=${f(av(J,j=>j.walkT))} workT=${f(av(J,j=>j.workT))} toStore=${f(av(J,j=>j.toHome))} | walk%=${(100*acc.walk/Math.max(1,acc.walk+acc.work)).toFixed(0)} | orders ${JSON.stringify(Object.fromEntries(Object.entries(acc.farmOrder).map(([k,v])=>[k,+(v/n).toFixed(1)])))} fields=${farmAvail.length}`);
  wEnd+=win;reset();}}
console.log('END',Math.round(g.state.time),'wall',Math.round((Date.now()-t0)/1000));
