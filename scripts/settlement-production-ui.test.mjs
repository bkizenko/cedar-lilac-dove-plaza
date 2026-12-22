import {registerHooks} from 'node:module';import {readFileSync} from 'node:fs';import tsxCompiler from 'typescript';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('@/')){const url=new URL('../src/'+specifier.slice(2),import.meta.url).href;let last;for(const ext of ['', '.ts', '.tsx']){try{return next(url+ext,context);}catch(e){last=e;}}throw last;}try{return next(specifier,context);}catch(error){if(specifier.startsWith('.')&&!/\.[a-z]+$/.test(specifier)){try{return next(specifier+'.tsx',context);}catch{return next(specifier+'.ts',context);}}throw error;}},load(url,context,next){if(url.endsWith('.css'))return{format:'module',shortCircuit:true,source:''};if(url.endsWith('.tsx'))return{format:'module',shortCircuit:true,source:tsxCompiler.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{target:tsxCompiler.ScriptTarget.ES2022,module:tsxCompiler.ModuleKind.ESNext,jsx:tsxCompiler.JsxEmit.ReactJSX}}).outputText};return next(url,context);}});
import test from 'node:test';import assert from 'node:assert/strict';import {createElement as h} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
const {Game}=await import('../src/game/sim.ts');
const {applyEngineCommand}=await import('../src/game/engineDispatch.ts');
const {buildingsIn}=await import('../src/game/realm/regions.ts');
const {craftSiteReport}=await import('../src/game/craftSiteReport.ts');
const {productionDistricts,siteChoices,taskControl,cancelBatch}=await import('../src/ui/hearth/settlementProductionModel.ts');
const g=new Game();g.reset(345,2);g.enterIsland();g.state.buildings=[];g.state.units=[];
function building(type,x,team=0){
 const b=g.makeBld(type,x,30,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;
}
const west=building('townhall',0),east=building('townhall',100),westShop=building('workshop',50),eastHearth=building('hearth',80),far=building('hearth',210),foreign=building('hearth',75,1);
const worker=g.spawnUnit('worker',82,30,0);
g.state.communities=[{name:'Westwatch',hall:west.id},{name:'Eastbank',hall:east.id}];
g.state.production={version:1,projects:[
 {id:300,workplace:eastHearth.id,team:0,recipe:'cookMeat',phase:'complete',started:3,finished:22},
 {id:301,workplace:far.id,team:0,recipe:'cookMeat',phase:'lost',started:31,finished:33},
 {id:302,workplace:foreign.id,team:1,recipe:'cookMeat',phase:'complete',started:41,finished:60},
]};
test('settlement work uses the realm ownership rule even at ties and beyond hall range',()=>{
 const before=JSON.stringify(g.state.production);
 const empire=productionDistricts(g,null);assert.equal(empire.rows.length,5);
 assert.equal(empire.rows.find(r=>r.b===far).hallId,null);
 assert.equal(empire.rows.find(r=>r.b===westShop).hallId,west.id);
 for(const hall of [west,east]){
  const district=productionDistricts(g,hall.id);
  assert.deepEqual(new Set(district.rows.map(r=>r.b.id)),new Set(buildingsIn(g,{kind:'village',hallId:hall.id}).map(b=>b.id)));
 }
 assert.equal(empire.history.length,1);assert.equal(empire.history[0].site.district,'Eastbank');
 assert.equal(productionDistricts(g,west.id).history.length,0);
 assert.equal(JSON.stringify(g.state.production),before);
});
test('a real equipment order is placed at one site, with material costs and benefits, then cancelled there',()=>{
 const spear=siteChoices(g,eastHearth).find(r=>r.key==='spear');assert.match(spear.cost,/2 logs · 1 stone/);assert.match(spear.benefit,/defend/);
 assert.equal(applyEngineCommand(g,spear.command).accepted,true);
 assert.equal(productionDistricts(g,west.id).queued,0);assert.equal(productionDistricts(g,east.id).queued,1);
 assert.equal(applyEngineCommand(g,{...spear.command,cancel:true}).accepted,true);
 assert.equal(productionDistricts(g,east.id).queued,0);
});
test('cancellation distinguishes a single batch from a recurring plan and pause controls use the original maker',()=>{
 const o={recipe:'cookMeat',site:eastHearth.id},plan={...o,plan:{mode:'continuous',amount:1,priority:1}};
 g.state.batchOrders=[o,plan];assert.equal(productionDistricts(g,east.id).queued,2);
 assert.equal(applyEngineCommand(g,cancelBatch(plan)).accepted,true);assert.deepEqual(g.state.batchOrders,[o]);
 assert.equal(applyEngineCommand(g,cancelBatch(o)).accepted,true);assert.equal(productionDistricts(g,east.id).queued,0);
 worker.order='hold';worker.weaponWork={workplace:eastHearth.id,kind:'spear',progress:4,duration:32};
 const job=craftSiteReport(g,eastHearth).jobs[0],cmd=taskControl(eastHearth.id,job);
 assert.equal(cmd.actorId,worker.id);assert.equal(cmd.action,'pause');
 assert.equal(applyEngineCommand(g,cmd).accepted,true);
 assert.equal(productionDistricts(g,east.id).paused,1);assert.equal(worker.weaponWork.progress,4);
 assert.equal(taskControl(eastHearth.id,craftSiteReport(g,eastHearth).jobs[0]).action,'resume');
});
test('the Craft panel starts empire-wide with district names, the live work queue and past deliveries',async()=>{
 worker.weaponWork={workplace:eastHearth.id,kind:'spear',progress:4,duration:32,paused:true};
 const {SettlementProduction}=await import('../src/ui/hearth/SettlementProduction.tsx');
 const html=renderToStaticMarkup(h(SettlementProduction,{engine:{game:g,dispatchEpoch:1},onChooseSite(){}},'Empire shortcuts'));
 for(const s of ['Entire empire','Eastbank','Westwatch','Paused','Resume','Recent completed batches','Cook meat','Empire shortcuts','Locate'])assert.ok(html.includes(s),s);
});
test('a single town shows practiced crafts and exchange, excludes empire shortcuts and outlying workplaces',async()=>{
 const {SettlementProduction}=await import('../src/ui/hearth/SettlementProduction.tsx');
 const settlements=g.state.settlements;
 try{
  g.state.settlements={version:1,capital:west.id,halls:[],nextReviewIndex:0};
  east.localPractice={cooking:{xp:1200,batches:11}};
  const html=renderToStaticMarkup(h(SettlementProduction,{engine:{game:g,dispatchEpoch:1},onChooseSite(){},initialHallId:east.id},'Empire shortcuts'));
  for(const s of ['Local skills','Quick to learn','11 batches','Trade between towns','Set export','Importing town','Goods to export','Cook meat'])assert.ok(html.includes(s),s);
  for(const s of ['Empire shortcuts','Outlying site',' #'+westShop.id])assert.ok(!html.includes(s),s);
 }finally{g.state.settlements=settlements;delete east.localPractice;}
});
test('a reserve plan sets a local output target and can be stopped without paying for or deleting work',()=>{
 const cook=siteChoices(g,eastHearth).find(r=>r.recipe==='cookMeat');
 assert.match(cook.cost,/4 raw meat/);assert.match(cook.result,/4 cooked meat/);
 const before=structuredClone(g.state.production),plan={mode:'reserve',amount:16,priority:2};
 assert.equal(applyEngineCommand(g,{...cook.command,plan}).accepted,true);
 const site=productionDistricts(g,east.id).rows.find(r=>r.b===eastHearth);
 assert.equal(site.batches.length,1);assert.deepEqual(site.batches[0].plan,plan);
 assert.equal(applyEngineCommand(g,cancelBatch(site.batches[0])).accepted,true);
 assert.equal(productionDistricts(g,east.id).queued,0);
 assert.deepEqual(g.state.production,before);
});
test('Prepare hides exposes both finished materials without leaving the butcher, in Craft and the selected site',async()=>{
 const {SettlementProduction}=await import('../src/ui/hearth/SettlementProduction.tsx');
 const {ProductionControls}=await import('../src/ui/ProductionControls.tsx');
 const yard=building('butcher',4),rack=building('dryrack',9),tanner=building('tanner',16);
 g.state.selBld=yard;
 g.state.batchOrders=[{site:yard.id,recipe:'fleshHide'}];
 const engine={game:g,dispatchEpoch:1},before=JSON.stringify(g.state.batchOrders);
 const local=renderToStaticMarkup(h(SettlementProduction,{engine,onChooseSite(){},initialHallId:west.id}));
 const onsite=renderToStaticMarkup(h(ProductionControls,{engine}));
 for(const text of [local,onsite])for(const s of ['Prepare hides','Dry skin','Tan leather'])assert.ok(text.includes(s),s);
 assert.equal(JSON.stringify(g.state.batchOrders),before);assert.ok(rack&&tanner);
});
