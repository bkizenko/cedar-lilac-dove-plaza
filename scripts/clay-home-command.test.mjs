import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {surveyClay} from '../src/game/pottery.ts';import {waterReachAt,workReachClay} from '../src/game/waterReach.ts';import {beginHomeUse,homeUseAI,housingAdoptionIssue,HOUSING_RULES} from '../src/game/housing.ts';import {encodeGame,decodeGame}from'../src/game/persistence.ts';
test('native bank click assigns existing working adult and physically delivers one finite clay packet',()=>{
 const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.visitorTimer=900;for(const t of g.state.tribes)t.thinkT=10000;
 const people=g.state.units.filter(u=>u.team===0),u=people[0];for(const p of people){p.jobLock=true;p.order='hold';}u.jobLock=false;u.order='gather';u.job='wood';
 assert.equal(surveyClay(g,u.id),true);const d=g.state.clay.deposits[0],reach=waterReachAt(g,{x:d.sourceX,z:d.sourceZ});assert.ok(reach);const initial=d.remaining,stock=g.tribe(0).items?.clay||0;
 assert.equal(workReachClay(g,reach,false),true);assert.equal(u.clayWork.depositId,d.id);assert.equal(g.tribe(0).items?.clay||0,stock,'click grants no goods');
 const start={x:u.x,z:u.z};for(let i=0;i<800&&u.clayWork;i++){g.state.paused=false;g.step(.2);}assert.deepEqual(g.simulationErrors,[]);assert.equal(u.clayWork,undefined,u.workReason);assert.equal(g.tribe(0).items.clay,stock+4);assert.equal(d.remaining,initial-4);assert.equal(g.state.clay.metrics.extracted,4);assert.equal(g.state.clay.metrics.delivered,4);assert.ok(Math.hypot(u.x-start.x,u.z-start.z)>1);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
test('explicit timber-home demonstration accepts Food role, protects direct lock/paid work, unlocks through actual use',()=>{
 const g=new Game();g.reset(42);g.enterIsland();g.world.heights.fill(4);g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.rebuildWalk();const b=g.makeBld('house',20,0,0);g.state.buildings.push(b);const u=g.spawnUnit('worker',0,0,0);b.housingReceipt={version:1,mode:'upgrade',paidBy:0,materials:{wood:24,stone:8,plantFibre:0},workSeconds:48,completedAt:0,makerId:u.id,demonstrationSeconds:0};u.job='food';u.jobLock=true;u.order='gather';
 assert.equal(beginHomeUse(g,b.id,0,u.id).accepted,false);u.foodRole=true;u.productionProjectId=999;assert.equal(beginHomeUse(g,b.id,0,u.id).accepted,false);delete u.productionProjectId;assert.equal(beginHomeUse(g,b.id,0,u.id).accepted,true);assert.ok(housingAdoptionIssue(g));const before={x:u.x,z:u.z};for(let i=0;i<1000&&u.housingUse;i++){g.state.time+=.1;g.navBudget=40;homeUseAI(g,u,.1);}assert.equal(u.housingUse,undefined,u.workReason);assert.equal(housingAdoptionIssue(g),null);assert.ok(Math.hypot(u.x-before.x,u.z-before.z)>1);assert.equal(HOUSING_RULES.plantFibre,0);
});
test('selected-home controls name the actual upgrade and learning actions without mutating the village',async()=>{
 const {registerHooks}=await import('node:module'),{readFileSync}=await import('node:fs'),ts=(await import('typescript')).default;const hook=registerHooks({resolve(specifier,context,next){try{return next(specifier,context);}catch(e){if(specifier.startsWith('.')&&!/\.[a-z]+$/.test(specifier))return next(specifier+'.tsx',context);throw e;}},load(url,context,next){if(url.endsWith('.tsx'))return{format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true};return next(url,context);}});try{const React=(await import('react')).default,{renderToStaticMarkup}=await import('react-dom/server'),{HousingControls}=await import('../src/ui/HousingControls.tsx');const g=new Game();g.reset(42);g.enterIsland();const u=g.state.units.find(u=>u.team===0),b=g.makeBld('hut',u.x+12,u.z,0);g.state.buildings.push(b);const engine={game:g},before=JSON.stringify(g.state);let html=renderToStaticMarkup(React.createElement(HousingControls,{engine,buildingId:b.id}));assert.match(html,/Upgrade to timber home/);assert.equal(JSON.stringify(g.state),before);b.type='house';b.housingReceipt={version:1,mode:'upgrade',paidBy:0,materials:{wood:24,stone:8,plantFibre:0},workSeconds:48,completedAt:0,makerId:u.id,demonstrationSeconds:0};const after=JSON.stringify(g.state);html=renderToStaticMarkup(React.createElement(HousingControls,{engine,buildingId:b.id}));assert.match(html,/Learn timber-home construction/);assert.equal(JSON.stringify(g.state),after);}finally{hook.deregister();}
});

test('Pine Strait pottery survey opens a real Dig clay order, with a single physical delivery before a hearth exists',async()=>{
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);
 const {createElement:h}=require('react'),{renderToStaticMarkup:render}=require('react-dom/server');
 const {HouseholdOrders}=await import('../src/ui/HouseholdOrders.tsx');
 const {clayOrderCommand}=await import('../src/ui/ClayOrderButton.tsx');
 const {householdOrder}=await import('../src/game/householdOrders.ts');
 const {planClay}=await import('../src/game/pottery.ts');
 const {applyEngineCommand}=await import('../src/game/engineDispatch.ts');
 const {VALLEYS,selectValley}=await import('../src/game/startingValleys.ts');
 const {newWorldArgs,coreStartOptions,DEFAULT_START_OPTIONS}=await import('../src/game/startOptions.ts');
 const {enableWildCraft}=await import('../src/game/wildCraft.ts');
 const a=newWorldArgs(coreStartOptions(selectValley(DEFAULT_START_OPTIONS,VALLEYS[0])));
 const g=new Game();g.reset(a.seed,21,{...a.request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();
 if(a.wildCraft)enableWildCraft(g);
 g.state.paused=false;
 for(let i=0;i<125;i++)g.step(.2);
 const engine={game:g};
 const renderCraft=()=>render(h(HouseholdOrders,{engine,onChooseSite(){}}));
 const send=cmd=>applyEngineCommand(g,cmd,{selectedUnitIds:[]});
 assert.match(renderCraft(),/Look for clay nearby/);
 const survey=send(householdOrder(g,'pottery').survey);
 assert.ok(survey.accepted,survey.reason);
 assert.match(renderCraft(),/Dig clay/);
 const plan=planClay(g),person=plan.person,d=plan.deposit,initial=d.remaining,stored=g.tribe(0).items?.clay||0;
 const order=clayOrderCommand(plan);
 assert.equal(order.kind,'request-clay');
 assert.equal(send(order).accepted,true);
 assert.equal(send(order).accepted,false);
 assert.equal(g.tribe(0).items?.clay||0,stored);assert.equal(d.remaining,initial);
 assert.equal(person.clayWork.depositId,d.id);
 assert.match(renderCraft(),/walking to the bank/);
 const phases=new Set();
 for(let i=0;i<700&&person.clayWork;i++){
  phases.add(person.clayWork.phase);
  if(person.clayWork.phase==='returning')assert.equal(person.itemCargo.clay,4);
  g.step(.2);
 }
 assert.deepEqual([...phases],['outbound','digging','returning']);
 assert.deepEqual(g.simulationErrors,[]);assert.equal(person.clayWork,undefined,person.workReason);
 assert.equal(d.remaining,initial-4);assert.equal(g.tribe(0).items.clay,stored+4);
 assert.equal(g.state.clay.metrics.extracted,4);assert.equal(g.state.clay.metrics.delivered,4);
 assert.match(renderCraft(),/4 clay in store/);
});

test('a requested bank waits for a delivery, survives an in-memory round trip, and leaves paid and locked work alone',async()=>{
 const {planClay,tickClay,requestClay}=await import('../src/game/pottery.ts');
 const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();g.state.weather='clear';
 const people=g.state.units.filter(u=>u.team===0),[worker,locked]=people;
 for(const u of people){u.jobLock=true;u.order='hold';}
 assert.equal(surveyClay(g,worker.id),true);
 Object.assign(worker,{jobLock:false,order:'return',carry:2,carryType:'stone'});
 const d=g.state.clay.deposits[0];
 assert.equal(planClay(g).action,'Queue clay');
 assert.equal(requestClay(g,d.id).accepted,true);assert.equal(requestClay(g,d.id).accepted,false);
 assert.equal(worker.carry,2);assert.equal(locked.jobLock,true);
 const loaded=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const hand=loaded.state.units.find(u=>u.id===worker.id),bank=loaded.state.clay.deposits.find(b=>b.id===d.id);
 loaded.state.time+=2;tickClay(loaded);
 assert.equal(hand.carry,2);assert.ok(bank.retryAt);
 Object.assign(hand,{carry:0,carryType:null,order:'idle'});
 loaded.state.time+=2;tickClay(loaded);
 assert.equal(hand.clayWork.depositId,d.id);assert.equal(bank.retryAt,undefined);
 assert.equal(loaded.state.units.filter(u=>u.clayWork).length,1);
});
