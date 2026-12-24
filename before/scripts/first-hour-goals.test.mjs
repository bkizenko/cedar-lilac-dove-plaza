import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {firstHourGoals,FIRST_HOUR_SECONDS} from '../src/ui/firstHourGoals.ts';
const fin=b=>b.build>=1,base=()=>({time:60,difficulty:'normal',buildings:[{type:'townhall',team:0,hp:10,build:1}],tribes:[{id:0},{id:1}]});
test('first-hour strip lists only goals still open, from live state, and hides when done or for experts',()=>{
 const s=base(),frozen=base(),fb=JSON.stringify(frozen);firstHourGoals(frozen,fin,()=>false);assert.equal(JSON.stringify(frozen),fb,'reading never mutates state');
 assert.equal(firstHourGoals(s,fin,()=>false).length,3);
 s.buildings.push({type:'hut',team:0,hp:10,build:.5});assert.equal(firstHourGoals(s,fin,()=>false).length,3,'unfinished hut is not a shelter yet');
 s.buildings[1].build=1;s.buildings.push({type:'warehouse',team:1,hp:10,build:1});
 assert.deepEqual(firstHourGoals(s,fin,()=>false),['Build a storehouse so food keeps — Build › Village','Find a neighbour — explore or send a scout'],'a rival storehouse does not count');
 s.buildings.push({type:'warehouse',team:0,hp:10,build:1});assert.deepEqual(firstHourGoals(s,fin,t=>t===1),[],'all done hides the strip');
 assert.deepEqual(firstHourGoals({...base(),difficulty:'hard'},fin,()=>false),[]);
 assert.deepEqual(firstHourGoals({...base(),time:FIRST_HOUR_SECONDS+1},fin,()=>false),[]);
 assert.deepEqual(firstHourGoals({...base(),tutorial:{active:true}},fin,()=>false),[],'tutorial mode keeps its own card');
});
test('strip is mounted on Hearth and Classic at 16px',()=>{
 assert.match(readFileSync(new URL('../src/ui/hearth/HudHearth.tsx',import.meta.url),'utf8'),/<FirstHourGoals engine=\{engine\} onChoose=/);
 assert.match(readFileSync(new URL('../src/ui/Hud.tsx',import.meta.url),'utf8'),/<FirstHourGoals engine=\{engine\} classic\/>/);
 assert.match(readFileSync(new URL('../src/ui/hearth/hearth.css',import.meta.url),'utf8'),/\.hw-goals\{[^}]*font-size:max\(16px/);
});
test('first-ten-minutes steps add collect and first child from real state, show at most three, and stay done',async()=>{
 const {firstSteps,FIRST_GOALS_SHOWN}=await import('../src/ui/firstHourGoals.ts');
 const s=base(),open={gathered:false,child:false};
 const all=firstHourGoals(s,fin,()=>false,open);assert.equal(all.length,FIRST_GOALS_SHOWN);assert.match(all[0],/^Collect food and wood/);
 s.buildings.push({type:'hut',team:0,hp:10,build:1},{type:'warehouse',team:0,hp:10,build:1});
 assert.deepEqual(firstHourGoals(s,fin,t=>t===1,open),['Raise a first child — a sheltered, fed couple at the hearth'],'a finished hut means the village has gathered');
 assert.deepEqual(firstHourGoals(s,fin,t=>t===1,{gathered:true,child:true}),[]);
 const state={},units=[{team:0,hp:10,carry:0,order:'move'}];
 assert.deepEqual(firstSteps(state,units),{gathered:false,child:false});
 units[0].carry=2;assert.equal(firstSteps(state,units).gathered,true);
 units[0].carry=0;assert.equal(firstSteps(state,units).gathered,true,'a step done once stays done');
 units.push({team:1,hp:10,parents:[4,5]});assert.equal(firstSteps(state,units).child,false,'a rival child is not ours');
 units.push({team:0,hp:10,parents:[4,5]});assert.equal(firstSteps(state,units).child,true);
});
test('the guide can be dismissed with a 44px Hide button and never blocks play',()=>{
 const src=readFileSync(new URL('../src/ui/FirstHourGoals.tsx',import.meta.url),'utf8');
 assert.match(src,/Hide the first steps guide/);assert.match(src,/localStorage\.setItem\(HIDE_KEY,'1'\)/);
 assert.match(readFileSync(new URL('../src/ui/hearth/hearth.css',import.meta.url),'utf8'),/\.hw-goals-hide\{[^}]*min-height:44px;min-width:44px/);
});

test('the guide targets the real starter buildings even as other steps retire',async()=>{
 const {firstHourGuide}=await import('../src/ui/firstHourGoals.ts');
 const {BUILDINGS,BUILD_ORDER}=await import('../src/game/constants.ts');
 const s=base(),steps={gathered:false,child:false};
 const routes=()=>firstHourGuide(s,fin,()=>false,steps).map(({action})=>action);
 assert.deepEqual(routes(),['work','hut','warehouse']);
 for(const id of ['hut','warehouse']){
  assert.ok(BUILD_ORDER.includes(id));
  assert.equal(BUILDINGS[id].age,0);
 }
 steps.gathered=true;
 assert.deepEqual(routes(),['hut','warehouse','explore']);
 s.buildings.push({type:'hut',team:0,hp:10,build:1});
 assert.deepEqual(routes(),['warehouse','explore','family']);
 s.buildings.push({type:'warehouse',team:0,hp:10,build:1});
 assert.deepEqual(routes(),['explore','family']);
});

test('Pine Strait offers two native guide buttons, each matching one enabled camp tile with an accessible price',async()=>{
 const {createRequire}=await import('node:module');
 const require=createRequire(import.meta.url),{createElement:h}=require('react'),{renderToStaticMarkup:render}=require('react-dom/server');
 const {FirstHourGoals}=await import('../src/ui/FirstHourGoals.tsx');
 const {BuildTray}=await import('../src/ui/hearth/parts.tsx');
 const {Game}=await import('../src/game/sim.ts');
 const {VALLEYS,selectValley}=await import('../src/game/startingValleys.ts');
 const {newWorldArgs,coreStartOptions,DEFAULT_START_OPTIONS}=await import('../src/game/startOptions.ts');
 const g=new Game(),a=newWorldArgs(coreStartOptions(selectValley(DEFAULT_START_OPTIONS,VALLEYS.find(v=>v.seed===778))));
 g.reset(a.seed,21,{...a.request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
 g.enterIsland();
 const engine={game:g},hud=g.snapshot();
 const guide=render(h(FirstHourGoals,{engine,onChoose(){}}));
 for(const [focusBuild,goal] of [['hut','shelter'],['hearth','hearth']]){
  assert.ok(guide.includes('Build a '+goal+'</button>'));
  const b=hud.buildOptions.find(b=>b.type===focusBuild);
  const tray=render(h(BuildTray,{engine,hud,tab:'Village',focusBuild,setTab(){},onPick(){}}));
  const highlighted=tray.match(/<button[^>]*hw-tile is-on[^>]*>/g)??[];
  assert.equal(highlighted.length,1);
  assert.ok(highlighted[0].includes('aria-label="'+b.name+'"'));
  assert.ok(highlighted[0].includes('aria-description="'+b.cost.wood+' '));
  if(hud.wood<b.cost.wood)assert.match(highlighted[0],/Needs \d+ more logs/);
  assert.doesNotMatch(highlighted[0],/disabled|tabindex="-1"/);
 }
 assert.equal(g.tribe(0).wood,hud.wood);
 assert.equal(g.state.placing,null);
});
test('a home camp is shown the way to far food until it has sent somebody',()=>{
 const s={...base(),stoneCampVersion:1,foragers:{peoples:{0:{home:1}}},buildings:['hut','hearth','warehouse'].map(type=>({type,team:0,hp:10,build:1}))},open=()=>firstHourGoals(s,fin,()=>true);
 assert.deepEqual(open(),['Send a camp to far food — Village › Camp']);s.foragers.peoples[0].camped=1;assert.deepEqual(open(),[]);
});
