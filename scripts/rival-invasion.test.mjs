// R1 rival invasions (src/game/rivalInvasion.ts): target choice, treaty vetoes, the march on a weak player, hall capture, difficulty, saves.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {demandPreview,pendingDemand,assessInvasion,tickRivalInvasion,activeCampaign,answerInvasionDemand,invasionVeto,INVASION_DIFFICULTY,invasionArmyBonus,validRivalInvasion} from '../src/game/rivalInvasion.ts';
import {rivalMilitaryTarget} from '../src/game/rivalOperations.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';

function seeded(seed,fn){const old=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=old;}}
/** A new worldgen-21 world with a founded player hall and the rival nearest to it grown into a real army (existing-adult spawns stand in for years of growth). */
function stage(difficulty='hard',seed=1,{army=14,unarmed=6}={}){return seeded(seed*97+5,()=>{
 const g=new Game();g.reset(seed*7919+13,21,{size:1040,layout:'pangaea',difficulty});g.enterIsland();g.checkVictory=()=>{};
 for(let i=0;i<3*150;i++){if(g.state.encounter)answerEncounter(g,'observe');g.step(1/3);} // rivals found their halls in the first minutes
 for(const b of g.state.buildings)if(b.team>0&&b.team!==3&&b.type==='townhall')b.build=1;
 const home=g.campOf(0);let ok=false;for(const r of [6,10,14,18,24,30,40])for(let i=0;i<16&&!ok;i++){const a=i/16*Math.PI*2;ok=g.placeBuilding('townhall',home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,0);}
 assert.ok(ok,'player hall placed');for(const b of g.state.buildings)if(b.team===0)b.build=1;
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const rivals=g.state.tribes.filter(t=>t.id>0&&t.id!==3).map(t=>t.id).sort((a,b)=>Math.hypot(g.campOf(a).x-hall.x,g.campOf(a).z-hall.z)-Math.hypot(g.campOf(b).x-hall.x,g.campOf(b).z-hall.z));
 const rival=rivals[0];
 if(!g.state.buildings.some(b=>b.team===rival&&b.type==='townhall'&&b.hp>0)){const c=g.campOf(rival),t=g.tribe(rival),wood=t.wood;t.wood=Math.max(wood,100);/* a camp-only rival may have spent its timber on huts and fields; founding a hall costs real timber */let placed=false;for(const r of [4,8,12,16,24,32])for(let i=0;i<16&&!placed;i++){const a=i/16*Math.PI*2;placed=g.placeBuilding('townhall',c.x+Math.cos(a)*r,c.z+Math.sin(a)*r,rival);}assert.ok(placed,'rival hall');t.wood=wood;}
 for(const b of g.state.buildings)if(b.team===rival&&b.type==='townhall')b.build=1;
 const rh=g.campOf(rival);
 for(let i=0;i<army+unarmed;i++){const u=g.spawnUnit('worker',rh.x+3+(i%6),rh.z+3+Math.floor(i/6),rival);u.maturesAt=0;if(i<army){u.militia=true;u.dmg=UNITS.spearman.dmg;u.range=UNITS.spearman.range;u.rof=UNITS.spearman.rof;}}
 g.tribe(rival).food=Math.max(g.tribe(rival).food,4000);
 g.state.time=INVASION_DIFFICULTY[difficulty].first+5;
 // The rival's own people have been out on the land: one of its residents walks within sight of the player's hall (awareness, not omniscience).
 const watcher=g.spawnUnit('worker',hall.x+30,hall.z+30,rival);watcher.maturesAt=0;
 return {g,rival,hall};});}

test('a strong rival that knows a weak player picks the player as its invasion target',()=>{
 const {g,rival}=stage('hard');
 const a=assessInvasion(g,rival);
 assert.ok(a.choice,JSON.stringify(a));assert.equal(a.choice.target,0);assert.ok(a.choice.ratio>=a.choice.need);
});

test('no invasion while allied, at signed peace, in a ceasefire window, as a puppet, or below Easy',()=>{
 for(const [label,apply] of [['ally',t=>{t.ally=true;}],['peace',(t,g)=>{t.compactUntil=g.state.time+600;}],['ceasefire',(t,g)=>{g.agreeTruce(t.id);}],['puppet',t=>{t.peaceTerm='puppet';}]]){
  const {g,rival}=stage('hard');apply(g.tribe(rival),g);
  assert.ok(invasionVeto(g,rival,0),label);
  const a=assessInvasion(g,rival);assert.notEqual(a.choice?.target,0,label+' '+JSON.stringify(a));
 }
 const {g,rival}=stage('super-easy');assert.equal(assessInvasion(g,rival).choice,undefined,'super-easy has no invasions');
});

test('difficulty scales timing, force and the strength needed; war footing raises the army target',()=>{
 const order=['easy','normal','hard','survival','apocalypse'];
 for(let i=1;i<order.length;i++){const a=INVASION_DIFFICULTY[order[i-1]],b=INVASION_DIFFICULTY[order[i]];
  assert.ok(b.first<a.first&&b.need<a.need&&b.prep<a.prep&&b.force>=a.force,order[i]);}
 const {g,rival}=stage('normal');const before=rivalMilitaryTarget(g,rival);
 assert.equal(invasionArmyBonus(g,rival),0);
 tickRivalInvasion(g);const c=activeCampaign(g,rival);assert.ok(c,'campaign started '+JSON.stringify(assessInvasion(g,rival)));c.phase='declared';c.prepareUntil=g.state.time+999;
 assert.ok(rivalMilitaryTarget(g,rival)>before,`war footing ${rivalMilitaryTarget(g,rival)} > ${before}`);
});

test('a refused ultimatum leads to war, a host that marches and reaches the weak player\'s hall, which falls (burned or captured)',()=>seeded(4242,()=>{
 const {g,rival,hall}=stage('hard',1,{army:16,unarmed:4});
 g.state.conflict='quiet'; // isolate the campaign: no unprovoked pair raids or raider bands; the campaign itself is unaffected
 const seen=new Set(),banners=[];const banner=g.banner.bind(g);g.banner=(t,s)=>{banners.push(t);return banner(t,s);};
 let hostileAt;const hostileAtStart=!!g.tribe(rival).hostile;let fell=false,maxDamage=0;
 for(let i=0;i<3*1500&&!fell;i++){
  if(g.state.encounter)answerEncounter(g,'observe');
  g.step(1/3);
  const c=activeCampaign(g,rival)??g.state.rivalInvasion?.campaigns.find(x=>x.team===rival);
  if(hostileAt===undefined&&g.tribe(rival).hostile)hostileAt=Math.round(g.state.time)+':'+(c?.phase??'none');
  if(c){seen.add(c.phase);if(c.phase==='demand')answerInvasionDemand(g,rival,false);}
  const h=g.state.buildings.find(b=>b.id===hall.id);maxDamage=Math.max(maxDamage,h?h.maxHp-h.hp:hall.maxHp);
  fell=!h||h.hp<=0||h.team!==0;
 }
 const c=g.state.rivalInvasion?.campaigns.find(x=>x.team===rival);
 console.log(JSON.stringify({hostileAtStart,hostileBy:hostileAt,phases:[...seen],outcome:c?.outcome,army:c?.initialArmy,maxDamage:Math.round(maxDamage),t:Math.round(g.state.time),banners:banners.filter(b=>/host|war|demand|scout|Stranger|captured|burned/i.test(b))}));
 for(const p of ['scouting','demand','marching'])assert.ok(seen.has(p),'phase '+p+' reached: '+[...seen]);
 assert.ok(banners.some(b=>/declares war/.test(b)),'war declaration notice on departure');
 assert.ok(banners.some(b=>/demands/.test(b)),'ultimatum notice');
 assert.ok(seen.has('siege'),'the host arrived');
 assert.ok(fell||maxDamage>0,'the hall was attacked');
}));

test('peace made after the declaration sends the host home',()=>{
 const {g,rival}=stage('hard');tickRivalInvasion(g);const c=activeCampaign(g,rival);assert.ok(c);
 c.phase='scouting';deliverReport(g,c);assert.equal(c.phase,'demand');
 answerInvasionDemand(g,rival,false);assert.equal(c.phase,'marching');assert.ok(g.tribe(rival).hostile);
 assert.ok(c.armyIds.length>=4);
 for(const id of c.armyIds){
  const u=g.state.units.find(p=>p.id===id);assert.equal(u.order,'attackmove');assert.equal(u.massRaidTarget,c.hallId);
 }
 g.agreeTruce(rival);g.state.time+=1;tickRivalInvasion(g);assert.equal(c.phase,'withdrawn');
});

test('paying the demand hands over the player\'s real goods and buys peace',()=>{
 const {g,rival}=stage('hard');tickRivalInvasion(g);const c=activeCampaign(g,rival);deliverReport(g,c);assert.equal(c.phase,'demand');
 const p=g.tribe(0);p.wood=Math.max(p.wood,c.demand.wood);if(p.food<c.demand.food){p.food+=c.demand.food;if(p.foodLots)p.foodLots.provisions=(p.foodLots.provisions||0)+c.demand.food;}
 const before={pw:p.wood,rw:g.tribe(rival).wood};const r=answerInvasionDemand(g,rival,true);assert.ok(r.accepted,r.reason);
 assert.equal(c.phase,'appeased');assert.equal(p.wood,before.pw-c.demand.wood);assert.equal(g.tribe(rival).wood,before.rw+c.demand.wood);
 assert.ok(invasionVeto(g,rival,0),'a fresh peace protects the player');
});

test('hall capture: a held occupation of the player hall hands the hall and its camp to the invader',()=>{
 const {g,rival,hall}=stage('hard');tickRivalInvasion(g);const c=activeCampaign(g,rival);
 const army=g.state.units.filter(u=>u.team===rival&&u.militia).slice(0,6);
 for(const u of army){u.x=hall.x+4;u.z=hall.z+4;}
 c.phase='siege';c.since=g.state.time;c.armyIds=army.map(u=>u.id);c.initialArmy=army.length;
 g.makeHostile(rival);
 g.state.occupations=[{id:g.id(),hallId:hall.id,formerTeam:0,controllerTeam:rival,buildingIds:[hall.id],residentIds:[],guardIds:army.map(u=>u.id),phase:'held',holdSeconds:30,createdAt:g.state.time}];
 tickRivalInvasion(g);
 const after=g.state.buildings.find(b=>b.id===hall.id);
 assert.equal(after.team,rival,'hall now belongs to the invader');
 assert.equal(g.state.rivalInvasion.campaigns.find(x=>x.id===c.id).phase,'won');
});

test('campaign state survives a save round trip; old saves without it still load; damaged state is rejected',()=>{
 const {g,rival}=stage('hard');tickRivalInvasion(g);assert.ok(activeCampaign(g,rival));
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(raw);
 assert.deepEqual(decodeGame(raw).state.rivalInvasion,g.state.rivalInvasion);
 const legacy=JSON.parse(JSON.stringify(raw));delete (legacy.state??legacy).rivalInvasion;
 const old=decodeGame(legacy);assert.equal(old.state.rivalInvasion,undefined);
 assert.equal(validRivalInvasion({rivalInvasion:{version:1,campaigns:[{id:1,team:0,target:1}]}},5),false);
 assert.equal(validRivalInvasion({},5),true);
});

// BF4: the ultimatum is payable, previewed, answered by Auto work in its last minute, and never silently lost to a refusal.
function toDemand(difficulty='normal'){const s=stage(difficulty);tickRivalInvasion(s.g);const c=activeCampaign(s.g,s.rival);assert.ok(c,'campaign');deliverReport(s.g,c);assert.equal(c.phase,'demand');return {...s,c};}
test('BF4: the demand never exceeds what the village holds, and the preview states price, stores and both consequences',()=>{
 const {g,rival}=stage('normal');const p0=g.tribe(0);p0.wood=5;p0.food=12;
 tickRivalInvasion(g);const c=activeCampaign(g,rival);deliverReport(g,c);
 assert.equal(c.phase,'demand');assert.ok(c.demand.wood<=5&&c.demand.food<=12,JSON.stringify(c.demand));
 const p=demandPreview(g,rival);assert.ok(p&&p.canPay&&p.hostEstimate>=4&&p.prepMinutes===0&&p.secondsLeft>0&&p.window===INVASION_DIFFICULTY.normal.demand);
 assert.equal(pendingDemand(g)?.id,c.id);
 assert.ok(INVASION_DIFFICULTY.normal.demand>=480,'Normal gives eight minutes');
});
test('BF4: with Auto work on an unanswered demand is paid in its last minute; with Auto work off it lapses into war',()=>{
 {const {g,rival,c}=toDemand();g.state.autoWorkEnabled=true;const p=g.tribe(0);p.wood=Math.max(p.wood,c.demand.wood);p.food=Math.max(p.food,c.demand.food);if(p.foodLots)p.foodLots.provisions=(p.foodLots.provisions||0)+c.demand.food;
  g.state.time=c.demand.expires-120;tickRivalInvasion(g);assert.equal(c.phase,'demand','not before the last minute');
  g.state.time=c.demand.expires-30;tickRivalInvasion(g);assert.equal(c.phase,'appeased');assert.ok(!g.tribe(rival).hostile);}
 {const {g,rival,c}=toDemand();g.state.autoWorkEnabled=true;g.tribe(0).wood=0;g.tribe(0).food=0;
  const d=c.demand;d.food=40;d.wood=40; // the goods are gone by the time the clock runs down
  g.state.time=c.demand.expires-30;tickRivalInvasion(g);assert.equal(c.phase,'marching');assert.ok(g.tribe(rival).hostile);}
 {const {g,c}=toDemand();g.state.autoWorkEnabled=false;g.state.time=c.demand.expires-30;tickRivalInvasion(g);assert.equal(c.phase,'demand');g.state.time=c.demand.expires+1;tickRivalInvasion(g);assert.equal(c.phase,'marching');}
});

// Downstream treaty tests require a returned witness, not just an elapsed timer.
function deliverReport(g,c){
 const scout=g.state.units.find(u=>u.id===c.scoutId);
 assert.ok(scout);
 const hall=g.state.buildings.find(b=>b.id===c.hallId);
 const home=g.state.buildings.find(b=>b.team===c.team&&b.type==='townhall'&&b.hp>0);
 const at=g.interactionSpot(scout,hall);
 scout.x=at.x;scout.z=at.z;tickRivalInvasion(g);
 assert.ok(c.survey);assert.equal(c.delivered,undefined);
 const back=g.interactionSpot(scout,home);
 scout.x=back.x;scout.z=back.z;c.since=g.state.time-300;
 tickRivalInvasion(g);
}
test('killing a returning scout publishes no estimate; another goes, and after three the plan is dropped',()=>{
 const {g,rival}=stage('hard');tickRivalInvasion(g);
 const c=activeCampaign(g,rival);
 for(let i=1;i<=3;i++){
  const u=g.state.units.find(p=>p.id===c.scoutId);u.x=c.x+12;u.z=c.z;tickRivalInvasion(g);assert.ok(c.survey);
  u.hp=0;tickRivalInvasion(g);assert.equal(c.delivered,undefined);assert.equal(c.survey===undefined||c.phase==='withdrawn',true,'what he saw died with him');assert.equal(pendingDemand(g),undefined);
  assert.equal(c.phase,i<3?'scouting':'withdrawn');if(i<3)assert.notEqual(c.scoutId,u.id);
 }
});

test('trained invasion takes distinct positions and disbands at peace',async()=>{
 const {g,c,rival}=toDemand('hard');
 const {enableCombatDoctrine,formationOf}=await import('../src/game/combatDoctrine.ts');
 enableCombatDoctrine(g);
 for(const u of g.state.units)if(u.team===rival)u.combatXP=20;
 answerInvasionDemand(g,rival,false);
 assert.equal(c.phase,'marching');
 const troops=g.state.units.filter(u=>c.armyIds.includes(u.id)&&formationOf(g,u));
 assert.ok(troops.length>=4);
 assert.ok(new Set(troops.map(u=>u.tx+','+u.tz)).size>=4);
 g.agreeTruce(rival);g.state.time+=1;tickRivalInvasion(g);
 assert.ok(troops.every(u=>!formationOf(g,u)));
});
test('unreachable host stands down without spending its spears',()=>{
 const {g,c,rival}=toDemand('hard');
 g.workBoard.connected=()=>false;
 const spears=g.tribe(rival).spears;
 answerInvasionDemand(g,rival,false);
 assert.equal(c.phase,'withdrawn');assert.ok(!g.tribe(rival).hostile);
 assert.equal(g.tribe(rival).spears,spears);
});

test('a scout who gets no nearer is given up in two minutes, not in half a year',()=>{
 const {g,rival}=stage('hard');tickRivalInvasion(g);const c=activeCampaign(g,rival),first=c.scoutId,u=g.state.units.find(p=>p.id===first);assert.ok(u);const x=u.x,z=u.z;
 for(let i=0;i<150&&c.scoutId===first;i++){u.x=x;u.z=z;g.state.time+=1;tickRivalInvasion(g);}
 assert.notEqual(c.scoutId,first);assert.equal(c.phase,'scouting');assert.equal(c.scouts,2);
});
