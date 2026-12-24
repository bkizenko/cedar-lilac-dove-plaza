// COLD1: winter cold. Tailor sews the warmest garment the stores can pay for, residents at the stores are upgraded in the cold months, cold Auto gatherers walk to a lit hearth before damage starts, and the HUD cold chip says who is cold and what to do. Default worlds (no shared routes / Auto off) are untouched.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{tickAutoClothing,garmentsToSew,autoClothingWanted,unclothed,AUTO_CLOTHING_RULES}from'../src/game/autoClothing.ts';import{calendar,yearSeconds}from'../src/game/settlement.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);
 const store=g.makeBld('warehouse',0,30,0);store.build=1;store.hp=store.maxHp;g.state.buildings.push(store);const tailor=g.makeBld('tailor',0,-20,0);tailor.build=1;tailor.hp=tailor.maxHp;g.state.buildings.push(tailor);g.rebuildWalk();return{g,store,tailor};}
function person(g,store,n,atStore=true){const out=[];for(let i=0;i<n;i++){const u=g.spawnUnit('worker',-6+i,2,0);u.order='idle';u.ageT=40000;if(atStore){const s=g.interactionSpot(u,store);u.x=s.x;u.z=s.z;}out.push(u);}return out;}
import{SEW_RECIPES,sewableTiers,bestStockedWarmth,UPGRADE_GAIN}from'../src/game/autoClothing.ts';import{GARMENT_WARMTH}from'../src/game/production.ts';import{coldAdvice}from'../src/game/coldAdvice.ts';import{tickSurvival,initializeSurvival,COLD_SEEK_RULES}from'../src/game/survivalNeeds.ts';import{detectAlerts}from'../src/ui/hearth/glanceReads.ts';
const sewingAny=g=>(g.state.production?.projects||[]).filter(p=>SEW_RECIPES.includes(p.recipe)&&!['complete','lost'].includes(p.phase));
const winter=g=>{g.state.time=yearSeconds(g)*.85;assert.equal(calendar(g).phase,3);};
test('COLD1: garment warmth tiers fit the model: hide coat +8 > wool +6 > leather +4 > skin +3',()=>{
 assert.deepEqual([GARMENT_WARMTH.hideCoat,GARMENT_WARMTH.woolCoat,GARMENT_WARMTH.leatherClothes,GARMENT_WARMTH.skinClothes],[8,6,4,3]);
});
test('COLD1: the tailor sews the warmest garment the stores can pay for',()=>{
 for(const[items,want]of[[{rawHide:4},'sewHideClothes'],[{rawHide:4,leather:2},'sewLeatherClothes'],[{rawHide:4,woolCloth:2,cordage:1,leather:2},'sewWoolCoat'],[{rawHide:4,driedSkin:2,leather:1,woolCloth:2,cordage:1},'sewHideCoat'],[{felt:2,cordage:1},'sewFeltCoat'],[{driedSkin:2},'sewSkinClothes']]){
  const{g,store}=fixture();const hh=g.makeBld('hearth',0,50,0);hh.build=1;hh.hp=hh.maxHp;g.state.buildings.push(hh);person(g,store,3);g.tribe(0).items={...items};assert.equal(sewableTiers(g)[0].recipe,want,JSON.stringify(items));
  if(/Wool|Felt/.test(want))continue;// real wool provenance (delivered woven cloth) is required to start the recipe: tier choice only here
  tickAutoClothing(g);const p=sewingAny(g);assert.ok(p.length>=1&&p.length<=2,'a batch started for '+want+' (one shelter has two work places)');assert.equal(p[0].recipe,want);
 }
});
test('COLD1: nothing sewable means no batch and no tailor request',()=>{
 const{g,store}=fixture();person(g,store,4);g.tribe(0).items={leather:1,rawHide:1};assert.equal(sewableTiers(g).length,0);tickAutoClothing(g);assert.equal(sewingAny(g).length,0);assert.equal(autoClothingWanted(g),false);
});
test('COLD1: in winter a person at the stores in a skin garment is moved up to a finished coat, and the old garment is kept as the spare; not in spring, not for a +1 gain',()=>{
 const{g,store}=fixture();const[a,b]=person(g,store,2);a.garment={item:'skinClothes',condition:1};b.garment={item:'woolCoat',condition:1};g.tribe(0).items={hideCoat:3};
 assert.equal(bestStockedWarmth(g),8);tickAutoClothing(g);assert.equal(a.garment.item,'skinClothes','spring: left alone');
 winter(g);g.tribe(0).items={hideCoat:3};tickAutoClothing(g);assert.equal(a.garment.item,'hideCoat');assert.equal(a.spareGarment.item,'skinClothes');assert.equal(b.garment.item,'hideCoat','+6 -> +8 is exactly the gain');assert.equal(UPGRADE_GAIN,2);
 const{g:g2,store:s2}=fixture();const[c]=person(g2,s2,1);c.garment={item:'leatherClothes',condition:1};g2.tribe(0).items={woolCoat:2};winter(g2);g2.tribe(0).items={woolCoat:2};tickAutoClothing(g2);assert.equal(c.garment.item,'woolCoat','+4 -> +6 gain 2 equals the bar: upgraded');
});
test('COLD1: default worlds and Auto off never use the tiers',()=>{
 const{g,store}=fixture();const[u]=person(g,store,2);g.tribe(0).items={driedSkin:2,leather:1};g.state.autoWorkEnabled=false;assert.equal(tickAutoClothing(g),false);assert.equal(sewingAny(g).length,0);
 g.state.autoWorkEnabled=true;delete g.state.worldOptions.flowFieldVersion;assert.equal(tickAutoClothing(g),false);assert.equal(u.garment,undefined);
});
function coldFixture(auto=true,flow=1){const{g,store,tailor}=fixture();g.state.autoWorkEnabled=auto;if(flow)g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:flow};else delete g.state.worldOptions.flowFieldVersion;g.clockState=(c=>()=>({...c(),weather:'Clear · -2°C'}))(g.clockState.bind(g));
 const h=g.makeBld('hearth',0,60,0);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);g.rebuildWalk();initializeSurvival(g);const u=g.spawnUnit('worker',0,150,0);u.order='gather';u.ageT=40000;u.carry=0;u.coldSeconds=0;return{g,u,h,store};}
test('COLD1: a cold Auto gatherer outside the fire walks to a lit hearth before damage starts; a brief chill, a load in hand, Auto off and default worlds are left alone',()=>{
 {const{g,u}=coldFixture();u.coldSeconds=COLD_SEEK_RULES.gathererSeconds+5;tickSurvival(g,.1);assert.equal(u.order,'hold');assert.match(u.workReason,/Warming up/);assert.ok(u.coldSeconds<SURVIVAL_RULES_GRACE());}
 {const{g,u}=coldFixture();u.coldSeconds=10;tickSurvival(g,.1);assert.equal(u.order,'gather','not cold long enough');}
 {const{g,u}=coldFixture();u.coldSeconds=80;u.carry=5;tickSurvival(g,.1);assert.equal(u.order,'gather','loaded hands finish the trip');}
 {const{g,u}=coldFixture(false);u.coldSeconds=80;tickSurvival(g,.1);assert.equal(u.order,'gather','Auto off: the player directs');}
 {const{g,u}=coldFixture(true,0);u.coldSeconds=80;tickSurvival(g,.1);assert.equal(u.order,'gather','default world');}
});
function SURVIVAL_RULES_GRACE(){return 180;}
test('COLD1: the cold advice names who is cold and the missing lever, from 20 s of exposure and two people',()=>{
 const{g,u,store}=coldFixture(false);const v=g.spawnUnit('worker',0,150,0);v.ageT=40000;assert.equal(coldAdvice(g),null,'nobody cold');
 u.coldSeconds=25;assert.equal(coldAdvice(g),null,'one person is not a chip');v.coldSeconds=30;
 g.tribe(0).wood=0;let a=coldAdvice(g);assert.equal(a.cold,2);assert.match(a.tip,/2 people are cold/);assert.match(a.tip,/firewood/);
 g.tribe(0).wood=200;g.state.buildings=g.state.buildings.filter(b=>b.type!=='hearth');a=coldAdvice(g);assert.match(a.tip,/build a Cooking hearth/);
 const h=g.makeBld('hearth',0,60,0);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);a=coldAdvice(g);assert.match(a.tip,/no clothes/);assert.match(a.tip,/Skin sewing shelter/);
 g.tribe(0).items={skinClothes:2};a=coldAdvice(g);assert.match(a.tip,/press Wear/);
 u.garment={item:'skinClothes',condition:1};v.garment={item:'skinClothes',condition:1};a=coldAdvice(g);assert.match(a.tip,/lit hearth/);
 v.coldSeconds=200;a=coldAdvice(g);assert.equal(a.freezing,1);assert.equal(a.worst.id,v.id);
});
test('COLD1: the HUD glance carries a Cold chip with the advice before anyone is freezing, and the read does not move the sim',()=>{
 const{g,u}=coldFixture(false);const v=g.spawnUnit('worker',0,150,0);v.ageT=40000;u.coldSeconds=30;v.coldSeconds=40;
 const before=JSON.stringify([g.state.time,u.coldSeconds,v.coldSeconds,g.tribe(0).wood]);const al=detectAlerts(g).filter(a=>a.kind==='cold');
 assert.equal(al.length,1);assert.equal(al[0].severity,'warning');assert.equal(al[0].count,2);assert.match(al[0].tip,/2 people are cold/);assert.equal(JSON.stringify([g.state.time,u.coldSeconds,v.coldSeconds,g.tribe(0).wood]),before);
 assert.equal(detectAlerts(g).filter(a=>a.kind==='freezing').length,0);
});
import{curingStep,curingWanted,curingWorkplaceWanted}from'../src/game/autoClothing.ts';
const build=(g,t,x)=>{const b=g.makeBld(t,x,0,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();return b;};
test('COLD1: surplus hides are cured (flesh, tan, dry) in a 2:1 dried-to-leather ratio only once everyone is clothed, and Auto growth asks for the missing yards one at a time',()=>{
 const{g,store}=fixture();build(g,'hearth',50);const ps=person(g,store,2);for(const u of ps)u.garment={item:'skinClothes',condition:1};
 g.tribe(0).items={rawHide:4,skinClothes:1};assert.equal(curingWanted(g),true,'covered and hides left over');
 assert.equal(curingWorkplaceWanted(g),'butcher');build(g,'butcher',60);assert.equal(curingWorkplaceWanted(g),'dryrack');build(g,'dryrack',70);assert.equal(curingWorkplaceWanted(g),'tanner');const tn=build(g,'tanner',80);assert.equal(curingWorkplaceWanted(g),null,'all yards stand');
 assert.equal(curingStep(g),'fleshHide');
 g.tribe(0).items={cleanHide:2,skinClothes:1};assert.equal(curingStep(g),'extractTannin','a leather needs tannin first (wood and water)');
 g.tribe(0).items={cleanHide:2,skinClothes:1,tannin:2};assert.equal(curingStep(g),'tanHide','0 leather, 0 dried: leather first');
 g.tribe(0).items={cleanHide:2,skinClothes:1,tannin:2,leather:1,driedSkin:1};assert.equal(curingStep(g),'drySkin','1 leather per 2 dried');
 g.tribe(0).items={cleanHide:2,skinClothes:1,tannin:2,leather:1,driedSkin:2};assert.equal(curingStep(g),'tanHide');
 g.tribe(0).items={rawHide:4};ps[0].garment=undefined;assert.equal(curingWanted(g),false,'a bare resident comes first: hides go to skin clothes');
});
test('COLD1: an unsewable wool tier falls through to the next tier instead of stalling the tailor',()=>{
 const{g,store}=fixture();build(g,'hearth',50);person(g,store,3);g.tribe(0).items={woolCloth:2,cordage:1,rawHide:4};assert.equal(sewableTiers(g)[0].recipe,'sewWoolCoat');tickAutoClothing(g);assert.equal(sewingAny(g)[0]?.recipe,'sewHideClothes');
});
test('COLD1: an Auto tick cures a hide at the butcher with a hand at the stores (real project)',()=>{
 const{g,store}=fixture();build(g,'hearth',50);const bu=build(g,'butcher',60);const ps=person(g,store,2);for(const u of ps)u.garment={item:'skinClothes',condition:1};g.tribe(0).items={rawHide:3,skinClothes:1};
 tickAutoClothing(g);const p=(g.state.production?.projects||[]).find(p=>p.recipe==='fleshHide');assert.ok(p,'fleshing started');assert.equal(p.workplace,bu.id);
 const{g:g2,store:s2}=fixture();build(g2,'butcher',60);person(g2,s2,2);g2.tribe(0).items={rawHide:3};g2.state.autoWorkEnabled=false;assert.equal(tickAutoClothing(g2),false);assert.equal((g2.state.production?.projects||[]).length,0,'Auto off: nothing');
});
