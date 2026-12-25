import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {PLOT,cropLine,groundOf,growPlot,onSeedEvent,pickGround,plotCrop,plotFood,plotWorkAI,plotsOf,seedYield,sowPlot,spillSeed,tickPlots,wetness,THIRST} from '../src/game/foragers/plots.ts';
import {beginCropTrial} from '../src/game/cultivation.ts';
const Y=600;
function world(seed=2007){
 let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const g=new Game();g.reset(seed,21,{...FULL_HEARTHWILD_FLAGS,preset:'island',size:1040,difficulty:'normal',yearLength:Y});g.enterIsland();g.checkVictory=()=>{};g.vision.fill(1);
 for(const u of g.state.units){u.order='idle';u.node=null;u.carry=0;}g.state.wildlife=[];g.state.time=.02*Y;g.state.weather='clear';return g;
}
const at=(g,part)=>{g.state.time=part*Y;};
/** The seasons pass over one patch, with or without somebody who looks after it. */
function pass(g,p,to,{care=true}={}){while(g.state.time<to*Y&&!p.dead){g.state.time+=2;if(care)p.care=1;growPlot(g,p,2);}}
/** One person walks there and does what is to be done. */
function work(g,p){const u=g.state.units.find(u=>u.id===p.who);assert.ok(u,'somebody has it in hand');u.x=p.x;u.z=p.z;for(let i=0;i<200&&u.studyCrop;i++)plotWorkAI(g,u,.2);return u;}
function patch(g,team,kind='grain'){g.tribe(team).cropSamples={[kind]:8};const r=sowPlot(g,team,kind);assert.ok(r.accepted,r.reason);work(g,r.plot);assert.equal(r.plot.dug,1);return r.plot;}

test('every people begins with seed that fell by its first camp, finds it growing, and only then thinks of sowing',()=>{
 const g=world();tickPlots(g,5);
 for(const team of [0,1,2]){const heap=plotsOf(g,team).filter(p=>p.spill);assert.equal(heap.length,1,`people ${team}`);assert.equal(cropLine(g,team,heap[0].kind)?.idea,undefined);
  at(g,.03);pass(g,heap[0],.2);const u=g.state.units.find(u=>u.team===team&&u.type==='worker');u.x=heap[0].x+2;u.z=heap[0].z;}
 tickPlots(g,5);for(const team of [0,1,2]){const k=plotsOf(g,team).find(p=>p.spill).kind,i=cropLine(g,team,k).idea;assert.equal(i.how,'midden');assert.ok(i.who);assert.equal(g.tribe(team).cultivated.length,0,'seeing is not knowing');}
});
test('a patch that is looked after ripens before the cold and teaches the plant, for any people',()=>{
 for(const team of [0,1]){const g=world(),before=g.tribe(team).cropSamples;const p=patch(g,team);assert.equal(g.tribe(team).cropSamples.grain,8-p.seed,'the seed is spent');void before;
  pass(g,p,.7);assert.equal(p.grow,1);assert.ok(plotCrop(g,p)>=PLOT.worked);const all=plotFood(g,p);assert.ok(all>p.seed*2);const u=g.state.units.find(u=>u.team===team&&u.type==='worker'&&!u.studyCrop);p.who=u.id;u.studyCrop='grain';u.order='hold';work(g,p);
  assert.deepEqual(g.tribe(team).cultivated,['grain']);assert.ok(cropLine(g,team,'grain').works.who);assert.equal(u.order,'return');assert.ok(u.carry>0,'the harvest is carried home');let home=u.carry;for(let i=0;i<20&&plotsOf(g).includes(p);i++){u.carry=0;u.carryType=null;delete u.carryFoodLots;p.who=u.id;u.studyCrop='grain';u.order='hold';work(g,p);home+=u.carry;}assert.ok(!plotsOf(g).includes(p));assert.equal(home,all,'load by load, nothing more and nothing less');}
});
test('patches fail for reasons that can be read, and the reason is remembered',()=>{
 const g=world();const dry=patch(g,0);g.state.weather='drought';if(wetness(g,dry.x,dry.z)>=THIRST.grain){g.world={...g.world,ecology:undefined,rivers:[]};}pass(g,dry,.9);assert.ok((dry.loss.dry??0)>0,'thirst shows');
 const h=world(),eaten=patch(h,0);for(const u of h.state.units){u.x+=60;}h.state.wildlife=[1,2,3].map(id=>({id:9e5+id,species:'deer',hp:5,maxHp:5,x:eaten.x+1,z:eaten.z+1}));pass(h,eaten,.9);assert.equal(eaten.dead,'eaten');
 const c=world();at(c,.45);const late=patch(c,0,'tubers');pass(c,late,1);assert.equal(late.dead,'cold');
 const w=world(),wild=patch(w,0);pass(w,wild,.72,{care:false});assert.ok((wild.loss.weeds??0)>.05);
 h.state.weather='clear';h.state.time=1.02*Y;tickPlots(h,1.5);
});
test('a failed sowing teaches where or how to try next, and thorn keeps the deer off',()=>{
 const g=world(),p=patch(g,0);for(const u of g.state.units)u.x+=60;g.state.wildlife=[1,2,3].map(id=>({id:9e5+id,species:'deer',hp:5,maxHp:5,x:p.x+1,z:p.z+1}));
 for(let i=0;i<400&&!p.dead;i++){g.state.time+=1;tickPlots(g,1);}assert.equal(p.dead,'eaten');assert.deepEqual(cropLine(g,0,'grain').lessons,['eaten']);assert.equal(cropLine(g,0,'grain').fail.why,'eaten');
 for(const u of g.state.units)u.x-=60;g.state.wildlife=[];at(g,1.02);g.tribe(0).wood=40;g.tribe(0).cropSamples={grain:4};const r=sowPlot(g,0,'grain');assert.ok(r.accepted,r.reason);assert.equal(r.plot.fence,1);
 g.tribe(1).cropSamples={grain:4};const other=sowPlot(g,1,'grain');assert.equal(other.plot.fence,undefined,'others have not learnt it');
});
test('lessons move the next patch to better ground',()=>{
 const g=world(),a=pickGround(g,0,'tubers');const l=(g.state.foragers.crops??={});l[0]={tubers:{tries:1,lessons:['dry','soil'],tame:0}};const b=pickGround(g,0,'tubers');assert.ok(a&&b);assert.ok(wetness(g,b.x,b.z,'clear')+groundOf(g,b)>=wetness(g,a.x,a.z,'clear')+groundOf(g,a)-1e-9);
});
test('people take it home from a neighbour, and with someone who marries in comes seed and what they know',()=>{
 const g=world();tickPlots(g,5);const p=patch(g,1);pass(g,p,.3);const u=g.state.units.find(u=>u.team===0&&u.type==='worker');g.state.foragers.crops[0]={};u.x=p.x+5;u.z=p.z;tickPlots(g,5);
 const i=cropLine(g,0,'grain').idea;assert.equal(i.how,'saw');assert.equal(i.from,1);assert.ok(cropLine(g,0,'grain').lessons.includes('weeds'));assert.equal(g.tribe(0).cultivated.length,0);
 const h=world();tickPlots(h,5);h.tribe(1).cultivated=['pulses'];h.tribe(1).seeds=20;h.tribe(0).cropSamples={};const bride=h.state.units.find(u=>u.team===0&&u.type==='worker'),had=h.tribe(1).seeds;
 onSeedEvent(h,{kind:'joined',team:0,from:1,unitId:bride.id,via:'migrant'});assert.equal(cropLine(h,0,'pulses').idea.how,'came');assert.equal(h.tribe(0).cropSamples.pulses,had-h.tribe(1).seeds,'the seed is theirs no longer');
});
test('seed kept year after year bears a little more; old peoples without a record are unchanged',()=>{
 const g=world();assert.equal(seedYield(g,0,'pulses'),1);g.state.foragers.crops={0:{grain:{tries:1,lessons:[],tame:0}},1:{grain:{tries:1,lessons:[],tame:1}}};assert.equal(seedYield(g,0,'grain'),1,'wild seed');assert.ok(seedYield(g,1,'grain')>1.1);
});
test('the player chooses the place; nothing is spent on bad ground; the order works without Auto work',()=>{
 const g=world();g.state.autoWorkEnabled=false;g.tribe(0).cropSamples={grain:4};const h=g.campOf(0);assert.equal(sowPlot(g,0,'grain',{x:1e4,z:0}).accepted,false);assert.equal(g.tribe(0).cropSamples.grain,4);
 const spot=pickGround(g,0,'grain');const u=g.state.units.find(u=>u.team===0&&u.type==='worker');u.order='hold';const r=sowPlot(g,0,'grain',spot,u.id);assert.ok(r.accepted,r.reason);assert.equal(r.plot.who,u.id);work(g,r.plot);assert.equal(u.order,'hold','back to waiting for orders');void h;
 assert.equal(beginCropTrial(g,'grain',0),false,'the seed is in the ground');
});
test('patches and what is known of plants survive a save; damaged records are dropped, not refused',()=>{
 const g=world();tickPlots(g,5);const p=patch(g,0);spillSeed(g,0,'pulses',50);const again=decodeGame(encodeGame(g));assert.deepEqual(again.state.foragers.plots,JSON.parse(JSON.stringify(g.state.foragers.plots)));assert.deepEqual(again.state.foragers.crops,JSON.parse(JSON.stringify(g.state.foragers.crops)));
 const bad=JSON.parse(JSON.stringify(encodeGame(g)));const s=bad.state??bad;s.foragers.plots.push({id:'x'},{...p,id:7e8,kind:'gold'});s.foragers.crops[0].grain={idea:{how:'magic'},tame:9};const ok=decodeGame(bad);assert.equal(ok.state.foragers.plots.length,g.state.foragers.plots.length);assert.equal(ok.state.foragers.crops[0].grain.tame,0);
});
