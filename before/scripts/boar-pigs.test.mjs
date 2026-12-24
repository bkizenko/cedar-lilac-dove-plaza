// POP1: a wild boar can be tamed into a pig by the ordinary husbandry practice (bait, handling, a pen), in every society; no research, no resource.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {beginHerdTaming,BOAR_GORE_DAMAGE} from '../src/game/husbandry.ts';
import {validDomesticationState,PIGLET_BONUS,DOMESTICATION_RULES as R} from '../src/game/domestication.ts';
import {herdRules,canPenWild,penKind,wildKind} from '../src/game/animalSpecies.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {applyHusbandryCommand} from '../src/game/husbandryCommands.ts';
import {boxCaptureCommands} from '../src/game/boxCapture.ts';
import {wildCaptureOffer} from '../src/ui/WildAnimalCapture.tsx';
import {speciesFor,lookFor} from '../src/scene/animalLife.ts';
import {tickRivalHerding,rivalHerdOf,RIVAL_HERD_RULES} from '../src/game/rivalHerding.ts';
import {validRivalCompetence} from '../src/game/rivalCompetence.ts';

const draw=(seed,id,i)=>{let n=(seed^Math.imul(id,0x45d9f3b)^Math.imul(i,0x27d4eb2d))>>>0;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return((n^(n>>>16))>>>0)/4294967296;};
function fixture({fauna=true,roll='success',seed=42}={}){
 const g=new Game();g.reset(seed,2,fauna?{populationVersion:1}:{});g.enterIsland();g.state.units=[];g.state.buildings=[];
 for(const k of ['trees','forage','stones','fish','wildlife','copper','iron'])g.state[k]=[];
 g.state.time=100;g.state.weather='clear';g.state.autoWorkEnabled=false;g.state.growthPolicy='stable';g.state.paused=false;g.state.nightWork=true;delete g.state.survivalVersion;
 g.raidT=g.seaT=g.calamityT=1e8;g.vision.fill(2);
 Object.assign(g.tribe(0),{food:1000,foodLots:{provisions:1000},wood:100});
 const c=g.campOf(0);let point;
 for(let r=20;r<90&&!point;r+=4)for(let i=0;i<24&&!point;i++){const x=c.x+Math.cos(i*Math.PI/12)*r,z=c.z+Math.sin(i*Math.PI/12)*r;if(!g.placementIssue('pen',x,z))point={x,z};}
 assert.ok(point);const hall=g.makeBld('townhall',c.x,c.z,0),pen=g.makeBld('pen',point.x,point.z,0);pen.w=pen.d=16;g.state.buildings=[hall,pen];g.rebuildWalk();
 let at;for(let r=8;r<30&&!at;r+=2)for(let i=0;i<24&&!at;i++){const x=c.x+Math.cos(i*Math.PI/12)*r,z=c.z+Math.sin(i*Math.PI/12)*r;if(g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.5)at={x,z};}assert.ok(at);const u=g.spawnUnit('worker',at.x,at.z,0);Object.assign(u,{order:'hold',jobLock:false});
 let wp;for(let r=10;r<26&&!wp;r+=2)for(let i=0;i<24&&!wp;i++){const x=pen.x+Math.cos(i*Math.PI/12)*r,z=pen.z+Math.sin(i*Math.PI/12)*r;if(g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.5&&g.workBoard.connected(g,u.x,u.z,x,z)&&g.workBoard.connected(g,x,z,pen.x,pen.z))wp={x,z};}
 assert.ok(wp);let id=g.id();
 // an authored individual whose first handling roll is far above (refuses) or far below (accepts) any chance the rules can give
 while(!(roll==='success'?draw(seed,id,1)<.15:draw(seed,id,1)>.97))id=g.id();
 const a={id,species:'boar',x:wp.x,y:g.height(wp.x,wp.z),z:wp.z,facing:0,vx:0,vz:0,wanderT:10000,hp:24,maxHp:24,fly:0,scale:1.05,grazing:{x:wp.x,z:wp.z}};g.state.wildlife=[a];return{g,u,pen,a};
}
function drive(g,seconds,done){g.state.paused=false;const end=g.state.time+seconds;for(let n=0;n<Math.ceil(seconds*10)&&g.state.time<end&&!done();n++){g.step(.2);assert.deepEqual(g.simulationErrors,[]);}assert.ok(done(),'did not finish in time');}

test('rules: a boar is the hardest common animal to handle, a piglet far easier, and a boar is a pig once penned',()=>{
 assert.ok(R.baseChance.boar<R.baseChance.cattle,'boar are warier than cattle');assert.equal(PIGLET_BONUS>=.2,true);
 assert.equal(penKind('boar'),'pig');assert.equal(penKind('goat'),'goat');assert.equal(wildKind('pig'),'boar');assert.equal(wildKind('goat'),'goat');
 assert.ok(herdRules('pig').maturity<herdRules('goat').maturity&&herdRules('pig').gestation<herdRules('goat').gestation,'pigs breed fast');
 assert.equal(herdRules('boar').tamingFood,8);
});

test('only population worlds can pen a boar; classic worlds keep the old rule and say so',()=>{
 const{g,pen,u,a}=fixture({fauna:false});assert.equal(canPenWild(g,'boar'),false);assert.equal(beginHerdTaming(g,pen.id,u.id,'boar'),false);assert.match(g.state.banner,/cannot be penned/);
 assert.equal(canPenWild(g,'goat'),true);assert.equal(canPenWild(fixture().g,'boar'),true);
 assert.deepEqual(boxCaptureCommands(g,[a]),[],'a classic box over boar orders no capture');
});

test('the capture offer for a boar is real (pen, food, hands) and no longer says boars cannot be penned',()=>{
 const{g,pen,a}=fixture();const offer=wildCaptureOffer(g,a);assert.ok(offer&&!('reason' in offer),JSON.stringify(offer));assert.equal(offer.species,'boar');assert.equal(offer.food,8);assert.equal(offer.penId,pen.id);
 const classic=fixture({fauna:false});const no=wildCaptureOffer(classic.g,classic.a);assert.ok('reason' in no&&/click it to hunt/.test(no.reason)&&!/right-click/.test(no.reason),no.reason);
});

test('a handler tames a wild boar into a pig: bait paid, wild boar retired, a pig in the pen, save valid and reloadable',()=>{
 let{g,pen,u,a}=fixture();const food=g.tribe(0).food;
 const r=applyHusbandryCommand(g,{kind:'husbandry-order',penId:pen.id,action:'capture',species:'boar',animalId:a.id});assert.equal(r.accepted,true,r.reason);
 assert.equal(g.tribe(0).food,food-8);drive(g,400,()=>g.state.livestock?.length>0);
 const pig=g.state.livestock[0];assert.equal(pig.species,'pig');assert.equal(pig.id,a.id,'the same animal');assert.equal(pig.pen,pen.id);
 assert.equal(g.state.wildlife.some(c=>c.id===a.id),false,'it left the wild stock (no second meal)');
 assert.equal(validDomesticationState(g.state),true);
 const back=decodeGame(encodeGame(g));assert.equal(back.state.livestock[0].species,'pig');
 g.step(1);assert.deepEqual(g.simulationErrors,[]);
});

test('a refusal costs the bait and gores the handler (never kills), and the boar stays wild',()=>{
 const{g,pen,u,a}=fixture({roll:'refuse'});const hp=u.hp;
 assert.equal(beginHerdTaming(g,pen.id,u.id,'boar',false,a.id),true);drive(g,400,()=>g.state.units.find(p=>p.id===u.id)?.tamingWork===undefined);
 assert.equal(g.state.livestock?.length??0,0);assert.ok(g.state.wildlife.some(c=>c.id===a.id&&c.hp>0));
 assert.equal(u.hp,Math.max(1,hp-BOAR_GORE_DAMAGE));assert.ok(BOAR_GORE_DAMAGE<hp);
});

test('a piglet that still follows its dam is far likelier to take to handling than a grown boar',()=>{
 const{g,pen,u,a}=fixture({roll:'refuse'});
 a.beh={adult:1.05};a.scale=.6;beginHerdTaming(g,pen.id,u.id,'boar',false,a.id);
 const young=u.tamingWork.trial.chance;
 const f2=fixture({roll:'refuse'});f2.a.scale=1.05;beginHerdTaming(f2.g,f2.pen.id,f2.u.id,'boar',false,f2.a.id);
 assert.ok(young-f2.u.tamingWork.trial.chance>=PIGLET_BONUS-1e-9,`${young} vs ${f2.u.tamingWork.trial.chance}`);
});

test('a pig is drawn as the boar body without tusks and paler; releasing a ruined pen sends pigs back to the wild as boar',()=>{
 assert.equal(speciesFor('pig',7,true),'boar');
 const pig=lookFor({id:7,species:'pig',scale:1,adultScale:1,sex:'male'},true,0),boar=lookFor({id:7,species:'boar',scale:1,sex:'male'},false,0);
 assert.equal(pig.horns,false);assert.ok(pig.coat.tint[0]>boar.coat.tint[0]);
 const{g,pen,u,a}=fixture();beginHerdTaming(g,pen.id,u.id,'boar',false,a.id);drive(g,400,()=>g.state.livestock?.length>0);
 g.state.buildings=g.state.buildings.filter(b=>b.id!==pen.id);g.step(1);
 assert.equal(g.state.livestock.filter(p=>p.hp>0).length,0);assert.ok(g.state.wildlife.some(c=>c.id===a.id&&c.species==='boar'&&c.hp>0),'feral again');
});

// ---------- rivals ----------
const P=e=>({economy:e,growth:.5,military:.5,expansion:.5,diplomacy:.5});
function rivalGame(boarFlag){let n=777;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const g=new Game();g.reset(777,14,{size:1040,layout:'pangaea',...(boarFlag?{populationVersion:1}:{})});g.enterAsBand();
 const home=g.campOf(1);for(const [type,dx,dz] of [['townhall',0,0],['hut',12,10],['hut',-12,10]]){const b=g.makeBld(type,home.x+dx,home.z+dz,1);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}
 g.state.rivalCompetence.profiles['1']=P(.9);g.state.rivalCompetence.profiles['2']=P(.9);
 g.state.wildlife=g.state.wildlife.filter(a=>!['goat','sheep','boar'].includes(a.species));let placed=0;
 for(let i=0;i<80&&placed<6;i++){const r=14+i*1.3,ang=i*2.4,x=home.x+Math.cos(ang)*r,z=home.z+Math.sin(ang)*r;if(!g.walkable(x,z))continue;g.state.wildlife.push({id:g.id(),species:'boar',x,y:g.height(x,z),z,facing:0,vx:0,vz:0,wanderT:0,hp:30,maxHp:30,fly:0,scale:1,grazing:{x,z}});placed++;}
 while(g.state.units.filter(u=>u.team===1&&u.hp>0&&u.type==='worker').length<5)g.spawnUnit('worker',home.x,home.z,1);
 const t=g.tribe(1);t.food=20;t.foodLots=undefined;tickRivalHerding(g,1);t.food=900;t.foodLots=undefined;return g;}
const runHerd=(g,seconds)=>{const t0=g.state.time;for(let s=0;s<=seconds;s+=5){g.state.time=t0+s;g.tribe(1).food=Math.max(g.tribe(1).food,900);g.tribe(1).foodLots=undefined;tickRivalHerding(g,1);}};
test('a rival society tames wild boar into pigs by its own bait and odds; classic worlds leave boar alone',()=>{
 const g=rivalGame(true);const boarBefore=g.state.wildlife.filter(a=>a.species==='boar').length;runHerd(g,4000);
 const h=rivalHerdOf(g,1);assert.ok(h&&(h.pig??0)>0,JSON.stringify(h));assert.ok(g.state.wildlife.filter(a=>a.species==='boar').length<boarBefore,'real wild boar were taken');
 assert.equal(validRivalCompetence(g.state.rivalCompetence,g.state.tribes.length),true);
 const back=decodeGame(encodeGame(g));assert.equal(rivalHerdOf(back,1).pig,h.pig);
 const c=rivalGame(false);runHerd(c,4000);const hc=rivalHerdOf(c,1);assert.ok(!hc||(hc.pig??0)===0);assert.equal(c.state.wildlife.filter(a=>a.species==='boar'&&a.hp>0).length,6);
});

// ---------- pigs live as livestock ----------
import {assignHusbandry,husbandryAI,tickHusbandry,penAnimals} from '../src/game/husbandry.ts';
test('a fed, tended pair of pigs raises piglets on the pig clock (faster than goats), and a pig can be slaughtered for meat',()=>{
 const g=new Game();g.reset(123456,2,{populationVersion:1});g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.wildlife=[];
 g.world.heights.fill(4);g.state.time=100;g.state.weather='clear';g.vision.fill(2);
 const hall=g.makeBld('townhall',0,0,0),pen=g.makeBld('pen',20,0,0);g.state.buildings=[hall,pen];
 for(let i=0;i<5;i++)g.spawnUnit('worker',8+i,-6,0);Object.assign(g.tribe(0),{food:200,wood:100,foodLots:undefined});g.rebuildWalk();
 const pig=sex=>({id:g.id(),species:'pig',x:pen.x,y:4,z:pen.z,facing:0,vx:0,vz:0,wanderT:0,hp:4,maxHp:4,fly:0,scale:1,adultScale:1,team:0,pen:pen.id,sex,born:g.state.time-herdRules('pig').maturity,tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0});
 g.state.livestock=[pig('female'),pig('male')];assert.equal(assignHusbandry(g,pen.id),true);
 const drive=s=>{for(let i=0;i<s*10;i++){g.state.time+=.1;g.navBudget=40;for(const u of g.state.units)husbandryAI(g,u,.1);tickHusbandry(g,.1);}};
 drive(herdRules('pig').gestation+40);
 assert.equal(penAnimals(g,pen.id).length,3,'a piglet was born');assert.ok(penAnimals(g,pen.id).every(a=>a.species==='pig'));
 assert.equal(assignHusbandry(g,pen.id,'slaughter'),true,'a grown pig can be slaughtered');
 const back=decodeGame(encodeGame(g));assert.equal(penAnimals(back,pen.id).length,3);
});
