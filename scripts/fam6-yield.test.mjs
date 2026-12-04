// FAM6: why a 50-person village ate more than it harvested: grain-heavy fields (raw grain needs cooks) and no firewood for the cooks. Each rule fails when its switch is off.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{FAM6_RULES,GRAIN_FIELD_SHARE,COOK_WOOD_FLOOR,COOK_WOOD_SLOTS}from'../src/game/foodSafeguards.ts';
import{diversifyFields}from'../src/game/autoGrowth.ts';
import{cookingWoodShort}from'../src/game/foodPlan.ts';
function world(flow=true,n=14){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.setAutoWork(true);
 for(let i=0;i<n;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 return g;
}
const withSwitch=(k,v,f)=>{const o=FAM6_RULES[k];FAM6_RULES[k]=v;try{return f();}finally{FAM6_RULES[k]=o;}};
function fields(g,n){
 g.tribe(0).cultivated=['tubers','grain'];
 for(let i=0;i<n;i++){const b=g.makeBld('farm',20+i*4,20,0);b.build=1;b.hp=b.maxHp;b.cropType=i%2?'grain':'tubers';g.state.buildings.push(b);}
 return g.state.buildings.filter(b=>b.team===0&&b.type==='farm');
}
const grainCount=g=>g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&(b.cropType||'grain')==='grain').length;
test('FAM6 cropMix: unsown fields shed grain beyond its share (grain needs cooks, tubers do not)',()=>{
 const g=world();const fs=fields(g,20);assert.equal(grainCount(g),10);
 withSwitch('cropMix',false,()=>{diversifyFields(g,0);assert.equal(grainCount(g),10,'off: the old even spread keeps half on grain');});
 diversifyFields(g,0);assert.equal(grainCount(g),Math.floor(fs.length*GRAIN_FIELD_SHARE));
});
test('FAM6 cropMix: sown fields keep their crop; other worlds are untouched',()=>{
 const g=world();const fs=fields(g,20);for(const b of fs)if((b.cropType||'grain')==='grain'){b.crop={year:0,planted:1,tended:0,remaining:0,ripened:false,water:1,kind:'grain',sownAt:10};}
 diversifyFields(g,0);assert.equal(grainCount(g),10,'sown grain stays this year');
 const h=world(false);fields(h,20);withSwitch('cropMix',true,()=>{diversifyFields(h,0);});assert.equal(grainCount(h),10,'legacy world: not gated on');
});
test('FAM6 cookWood: raw food waiting and no firewood puts hands on the nearest tree above food tasks',()=>{
 const g=world();const h=g.makeBld('hearth',0,0,0);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);
 const t=g.tribe(0);t.food=200;t.foodLots={fish:150,grain:50};t.wood=COOK_WOOD_FLOOR-30;
 assert.equal(cookingWoodShort(g,0),true);
 t.wood=COOK_WOOD_FLOOR+10;assert.equal(cookingWoodShort(g,0),false,'enough wood');t.wood=1;
 t.foodLots={tubers:200};assert.equal(cookingWoodShort(g,0),false,'nothing raw to cook');t.foodLots={fish:150,grain:50};
 withSwitch('cookWood',false,()=>assert.equal(cookingWoodShort(g,0),false));
 const top=()=>{g.state.time+=2;g.workBoard.refresh(g);const l=g.workBoard.tasks.get(0)||[];return {food:Math.max(0,...l.filter(x=>x.kind==='food').map(x=>x.priority))};};
 const treePrio=()=>{g.state.time+=2;g.workBoard.refresh(g);const snap=g.workBoard.activeSnaps.get(0);if(!snap)return 0;let m=0;for(let i=0;i<snap.incl.length;i++)if(snap.incl[i]&&snap.slots[i]===COOK_WOOD_SLOTS)m=Math.max(m,snap.prio[i]);return m;};
 const on=treePrio(),off=withSwitch('cookWood',false,treePrio);
 assert.ok(on>0&&on>off,`anchor tree priority ${on} over ${off}`);
 assert.ok(on>185,`above every ordinary wood tier (<=185) and the backfill (170): ${on}`);
});
test('FAM6 cookWood: other worlds untouched',()=>{const g=world(false);const t=g.tribe(0);t.wood=0;t.foodLots={fish:100};t.food=100;assert.equal(cookingWoodShort(g,0),false);});
import{fieldYieldShort}from'../src/game/foodPlan.ts';
import{autoHearthCap}from'../src/game/cerealRules.ts';
import{farmHarvestEstimate,foodDemand}from'../src/game/settlement.ts';
import{yearSecondsOf}from'../src/game/calendarPacing.ts';
test('FAM6 yieldShare: the planner wants 1.5 years of eating on the ideal estimate in shared-routes worlds, not 1.15',()=>{
 const g=world();const fs=fields(g,4);const est=fs.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1),0),need1=foodDemand(g,0,0)*yearSecondsOf(g.state);
 // scale the village's mouths so the estimate sits at 1.3 years of eating
 const mouths=Math.max(1,Math.round(need1/(est/1.3)*g.state.units.filter(u=>u.team===0&&u.hp>0).length/Math.max(1,g.state.units.filter(u=>u.team===0&&u.hp>0).length)));
 const ratio=est/need1;g.state.units=g.state.units.filter(u=>u.team!==0||u.hp>0);
 // pick a ratio between 1.15 and 1.5 by adding fields until est/need is in the band
 let n=4;while(est/need1<1.3&&n<80){n++;}
 const need=foodDemand(g,0,0)*yearSecondsOf(g.state);const per=est/fs.length,cnt=Math.round(1.3*need/per);
 const g2=world();fields(g2,Math.max(1,cnt));
 assert.equal(fieldYieldShort(g2,0),true,'1.3 x: short under the grown share');
 withSwitch('yieldShare',false,()=>assert.equal(fieldYieldShort(g2,0),false,'off: 1.15 is already met'));
});
test('FAM6 cookSlots: more hearths for a raw backlog, shared-routes only (default cap unchanged)',()=>{
 assert.ok(autoHearthCap(51,600,true)>autoHearthCap(51,600,false));assert.ok(autoHearthCap(51,5000,true)<=10);assert.equal(autoHearthCap(5,0,true),autoHearthCap(5,0,false));
});
