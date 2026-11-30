import test from 'node:test';import assert from 'node:assert/strict';
import{Game}from'../src/game/sim.ts';
import{WORK_TOOLS,WORK_TOOL_IDS,workToolRecipeId,equipWorkTool,wearWorkTool,gatherToolStep,miningTimeFactor,validWorkToolsUnit,MINING_RULES}from'../src/game/workTools.ts';
import{PRODUCTION_RECIPES,ITEM_NAMES}from'../src/game/production.ts';
import{surveyClay,beginClayGather,clayIssue,CLAY_FROZEN_REASON}from'../src/game/pottery.ts';
import{CARCASS_HIDES,CARCASS_MEAT}from'../src/game/hunting.ts';
import{crossedImpact}from'../src/scene/characterAnim.ts';
import{yearSecondsOf}from'../src/game/calendarPacing.ts';
import{sfxRecipe}from'../src/scene/audioMix.ts';

test('every work tool is a craftable recipe producing exactly one tool, with a name and tier ladder',()=>{
  for(const id of WORK_TOOL_IDS){const r=PRODUCTION_RECIPES[workToolRecipeId(id)];assert.ok(r,id);assert.deepEqual(r.outputs,{[id]:1});assert.ok(ITEM_NAMES[id]);assert.ok(WORK_TOOLS[id].speed>1);}
  const ladder=(cls,order)=>{const ids=order;for(let i=1;i<ids.length;i++)assert.ok(WORK_TOOLS[ids[i]].speed>WORK_TOOLS[ids[i-1]].speed,cls+ids[i]);};
  ladder('axe',['stoneAxe','copperAxe','bronzeAxe','ironAxe']);ladder('pick',['antlerPick','stonePick','copperPick','bronzePick','ironPick']);ladder('hook',['fishingSpear','boneHook','copperHook','bronzeHook']);
  const net=WORK_TOOLS.fishingNet;for(const h of ['boneHook','copperHook','bronzeHook'])assert.ok(net.speed*(1+net.extraCatch)>WORK_TOOLS[h].speed,'net beats '+h);
});
test('mining by hand is slow and a pickaxe is faster; tools are issued from stores, wear out and break',()=>{
  assert.ok(MINING_RULES.bareHandTimeFactor>=6);assert.equal(miningTimeFactor('stone',{kind:'stone'}),MINING_RULES.bareHandTimeFactor);assert.equal(miningTimeFactor('wood',{kind:'tree'}),1);
  const g=new Game();g.reset(1,21,{size:1040,layout:'pangaea'});g.enterIsland();const u=g.state.units.find(u=>u.team===0&&u.type==='worker');
  assert.equal(gatherToolStep(g,u,'stone',{kind:'stone'},1),1,'bare hands');
  const items=g.tribe(0).items??(g.tribe(0).items={});items.stonePick=1;items.ironPick=1;
  assert.equal(gatherToolStep(g,u,'stone',{kind:'stone'},1),WORK_TOOLS.ironPick.speed,'best tier issued first');assert.equal(items.ironPick,0);assert.equal(items.stonePick,1);
  assert.ok(validWorkToolsUnit(u));wearWorkTool(g,u,'pickaxe',WORK_TOOLS.ironPick.lifeSeconds+1);assert.equal(u.workTools.pickaxe,undefined,'broke');
  assert.equal(gatherToolStep(g,u,'stone',{kind:'stone'},1),WORK_TOOLS.stonePick.speed,'next tool drawn');
  u.workTools.pickaxe.left=-5;assert.equal(validWorkToolsUnit(u),false);
});
test('clay cannot be dug in frozen winter ground and says why',()=>{
  const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();g.state.autoWorkEnabled=false;g.state.weather='clear';
  const u=g.state.units.find(u=>u.team===0&&u.type==='worker');assert.equal(surveyClay(g,u.id),true);const d=g.state.clay.deposits[0];
  assert.equal(clayIssue(g,u.id,d.id),null,'spring is fine');
  g.state.time=yearSecondsOf(g.state)*.8;assert.equal(clayIssue(g,u.id,d.id),CLAY_FROZEN_REASON);assert.equal(beginClayGather(g,u.id,d.id),false);assert.match(g.state.banner,/frozen/);
});
test('every huntable species yields hides by body size',()=>{
  for(const sp of Object.keys(CARCASS_MEAT))assert.equal(typeof CARCASS_HIDES[sp],'number',sp);
  assert.ok(CARCASS_HIDES.cattle>CARCASS_HIDES.goat&&CARCASS_HIDES.deer>=2&&CARCASS_HIDES.horse>CARCASS_HIDES.sheep&&CARCASS_HIDES.bird===0);
});
test('tool hits are timed to the swing phase and the sounds are tonal, not noise bursts',()=>{
  assert.equal(crossedImpact(.3,.45),true);assert.equal(crossedImpact(.45,.6),false);assert.equal(crossedImpact(.9,.5),true,'wrapped swing passing the impact phase');assert.equal(crossedImpact(.5,.9),false);assert.equal(crossedImpact(.9,.1),false);
  const r=()=>.5,pick=sfxRecipe('pick',r),axe=sfxRecipe('axe',r);
  assert.ok(pick.filter(p=>p.wave==='sine').length>=3,'metallic partials');assert.ok(pick.every(p=>p.wave!=='noise'||p.dur<=.02),'noise only as a tiny tick');
  assert.ok(axe.every(p=>p.wave!=='noise'||p.filter==='lowpass'),'axe noise is muffled');
  const a=sfxRecipe('axe',()=>.1)[0].f0,b=sfxRecipe('axe',()=>.9)[0].f0;assert.notEqual(a,b,'pitch varies per swing');
});
test('new worlds put useful stone near the starting camp',()=>{
  const g=new Game();g.reset(1,21,{size:1040,layout:'pangaea'});g.enterIsland();const c=g.campOf(0);
  const n=g.state.stones.filter(s=>s.amount>0&&Math.hypot(s.x-c.x,s.z-c.z)<130).length;assert.ok(n>=8,'stones within 130 m: '+n);assert.ok(g.state.stones.length>=240,'total '+g.state.stones.length);
});
