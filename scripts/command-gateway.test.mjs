import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {beginHaulageWork} from '../src/game/haulage.ts';
import {commandDiagnostics,COMMAND_RULES,acceptWorkerCommand} from '../src/game/commandGateway.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {callHands,doDeed,lookedAt} from '../src/game/walkTarget.ts';
function fixture(){
 const g=new Game();g.reset(123456);g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);
 g.state.buildings=[g.makeBld('townhall',0,38,0)];g.state.units=[];
 const u=g.spawnUnit('worker',0,62,0);u.selected=true;
 Object.assign(g.tribe(0),{wood:100,stone:50});g.rebuildWalk();
 return {g,u,hall:g.state.buildings[0]};
}
test('direct gathering interrupts paid crafting once and preserves materials and progress across save',()=>{
 const {g,u,hall}=fixture();assert.equal(beginHaulageWork(g,'sled',0,hall.id,u.id),true);
 u.haulageWork.progress=17;const wood=g.tribe(0).wood,stone=g.tribe(0).stone;
 const node=g.state.trees.find(n=>n.amount>0);g.issueGather(node);
 assert.equal(u.haulageWork,undefined);const project=g.state.haulageProjects[0];assert.equal(project.actorId,null);assert.equal(project.work.paused,true);assert.equal(project.work.progress,17);
 assert.equal(u.order,'gather');assert.equal(u.node,node);
 assert.equal(g.tribe(0).wood,wood);assert.equal(g.tribe(0).stone,stone);
 const restored=decodeGame(encodeGame(g));const worker=restored.state.units.find(p=>p.id===u.id);
 assert.equal(worker.haulageWork,undefined);assert.equal(restored.state.haulageProjects[0].work.progress,17);assert.equal(restored.state.haulageProjects[0].actorId,null);
 assert.equal(commandDiagnostics(g).accepted,1);
});
test('drill suspends paid work rather than leaving a competing active owner',()=>{
 const {g,u,hall}=fixture();assert.equal(beginHaulageWork(g,'sled',0,hall.id,u.id),true);
 g.tribe(0).age=1;g.tribe(0).food=10000;g.assignJob('drill');
 assert.equal(u.drill,0);assert.equal(u.haulageWork,undefined);assert.equal(g.state.haulageProjects[0].work.paused,true);assert.equal(g.state.haulageProjects[0].actorId,null);
});
test('locked direct Iron preserves a paid haulage assignment without reporting acceptance',()=>{
 const {g,u,hall}=fixture();assert.ok(beginHaulageWork(g,'sled',0,hall.id,u.id));
 g.tribe(0).age=1;u.haulageWork.progress=17;
 const project=g.state.haulageProjects[0],wood=g.tribe(0).wood,order=u.order;
 const ore={id:g.id(),kind:'iron',x:u.x,z:u.z-2,y:4,amount:10,maxAmt:10,regenT:0,scale:1,rich:1};g.state.iron=[ore];
 g.issueGather(ore);
 assert.match(g.state.banner,/Iron Age/i);
 assert.equal(project.actorId,u.id);assert.equal(project.work.paused,undefined);assert.equal(project.work.progress,17);
 assert.equal(u.order,order);assert.equal(g.tribe(0).wood,wood);
 assert.equal(commandDiagnostics(g).accepted,0,'a blocked target must not report acceptance');
});
test('a fully staffed Iron seam refuses direct orders without interrupting the paid worker',()=>{
 const {g,u,hall}=fixture();
 assert.ok(beginHaulageWork(g,'sled',0,hall.id,u.id));
 g.tribe(0).age=2;u.haulageWork.progress=17;
 const project=g.state.haulageProjects[0],wood=g.tribe(0).wood,order=u.order;
 const ore={id:g.id(),kind:'iron',x:u.x,z:u.z-2,y:4,amount:10,maxAmt:10,regenT:0,scale:1,rich:1};g.state.iron=[ore];
 const miners=[g.spawnUnit('worker',u.x-1,u.z,0),g.spawnUnit('worker',u.x+1,u.z,0)];
 for(const miner of miners){delete miner.maturesAt;Object.assign(miner,{job:'iron',jobLock:true,order:'gather',node:ore});}

 assert.equal(g.issueGather(ore),0);
 assert.equal(project.actorId,u.id,'a refusal must keep the original paid worker');
 assert.equal(project.work.progress,17);
 assert.equal(u.order,order);assert.equal(g.tribe(0).wood,wood);
 assert.match(g.state.banner,/all iron mining places/i);
 assert.equal(commandDiagnostics(g).accepted,0);
 assert.deepEqual(miners.map(miner=>miner.node),[ore,ore]);

 const restored=decodeGame(encodeGame(g)),resident=restored.state.units.find(person=>person.id===u.id);
 assert.equal(resident.haulageWork.progress,17);
 assert.equal(restored.state.haulageProjects[0].actorId,u.id);
 const [first,second]=miners.map(miner=>restored.state.units.find(person=>person.id===miner.id));
 const sameOre=restored.state.iron.find(resource=>resource.id===ore.id);
 first.order='hold';first.node=null;
 restored.clearSelect();restored.selectEntity(resident);
 assert.equal(restored.issueGather(sameOre),1);
 assert.equal(resident.node,sameOre);assert.equal(second.node,sameOre);
 assert.equal(restored.state.haulageProjects[0].work.paused,true);
 assert.equal(restored.state.haulageProjects[0].work.progress,17);
 assert.equal(restored.tribe(0).wood,wood);
});
test('one free Iron place keeps the incumbent and leaves excess paid work assigned',()=>{
 const {g,u,hall}=fixture();
 assert.ok(beginHaulageWork(g,'sled',0,hall.id,u.id));
 g.tribe(0).age=2;u.haulageWork.progress=17;
 const project=g.state.haulageProjects[0],wood=g.tribe(0).wood,order=u.order;
 const ore={id:g.id(),kind:'iron',x:u.x,z:u.z-2,y:4,amount:10,maxAmt:10,regenT:0,scale:1,rich:1};
 g.state.iron=[ore];
 const recruit=g.spawnUnit('worker',u.x-1,u.z,0),miner=g.spawnUnit('worker',u.x+1,u.z,0);
 for(const person of [recruit,miner])delete person.maturesAt;
 Object.assign(miner,{job:'iron',jobLock:true,order:'gather',node:ore,carry:2,carryType:'iron'});
 g.state.units=[recruit,u,miner];
 g.clearSelect();
 for(const person of [recruit,u,miner])g.selectEntity(person,true);

 const assigned=g.issueGather(ore);
 assert.equal(project.actorId,u.id,'the resident without a place keeps the paid project');
 assert.equal(assigned,1);
 assert.equal(recruit.node,ore);assert.equal(miner.node,ore);assert.equal(miner.carry,2);
 assert.equal(u.order,order);assert.equal(g.tribe(0).wood,wood);
 assert.deepEqual(commandDiagnostics(g).outcomes.map(row=>row.actorId),[recruit.id]);

 const restored=decodeGame(encodeGame(g));
 assert.equal(restored.state.haulageProjects[0].actorId,u.id);
 assert.equal(restored.state.units.find(person=>person.id===u.id).haulageWork.progress,17);
 assert.equal(restored.state.units.find(person=>person.id===miner.id).carry,2);
});
test('refused Iron does not take over first-person hands or report helpers',()=>{
 const {g,u}=fixture();g.tribe(0).age=1;u.order='return';u.carryType='wood';u.carry=2;
 const helper=g.spawnUnit('worker',u.x+1,u.z,0);helper.order='idle';delete helper.maturesAt;
 const ore={id:g.id(),kind:'iron',x:u.x,z:u.z-2,y:4,amount:10,maxAmt:10,regenT:0,scale:1,rich:1};g.state.iron=[ore];
 const seen={deed:'mine',word:'Mine iron',can:true,id:ore.id,node:ore};let began=false;
 assert.equal(doDeed(g,u,seen,()=>{began=true;}),false);
 assert.equal(began,false);assert.equal(u.order,'return');assert.equal(u.carry,2);
 assert.equal(callHands(g,u,seen),0);assert.equal(helper.order,'idle');assert.equal(helper.node,null);
 assert.equal(u.selected,true);assert.equal(helper.selected,false);
});
test('the Iron prompt and the first-person orders open together',()=>{
 const {g,u}=fixture();g.tribe(0).age=1;
 g.state.trees=[];g.state.stones=[];g.state.copper=[];g.state.forage=[];g.state.fish=[];g.state.wildlife=[];g.state.buildings=[];
 const helper=g.spawnUnit('worker',u.x+4,u.z,0);helper.order='idle';delete helper.maturesAt;
 const ore={id:g.id(),kind:'iron',x:u.x,z:u.z-2,y:4,amount:10,maxAmt:10,regenT:0,scale:1,rich:1};g.state.iron=[ore];
 const see=()=>lookedAt(g,u,{x:u.x,y:4.8,z:u.z},0,0);
 const blocked=see();assert.equal(blocked.id,ore.id);assert.equal(blocked.can,false);assert.match(blocked.word,/Iron Age/);
 g.tribe(0).age=2;
 const open=see();assert.equal(open.can,true);assert.equal(open.word,'Mine iron');
 let began=false;assert.equal(doDeed(g,u,open,()=>{began=true;}),true);assert.equal(began,true);assert.equal(u.node,ore);
 assert.equal(callHands(g,u,open),1);assert.equal(helper.node,ore);
});
test('the first-person Iron prompt follows occupied places in the same simulation step',()=>{
 const {g,u}=fixture();g.tribe(0).age=2;
 g.state.trees=[];g.state.stones=[];g.state.copper=[];g.state.forage=[];g.state.fish=[];g.state.wildlife=[];g.state.buildings=[];
 const ore={id:g.id(),kind:'iron',x:u.x,z:u.z-2,y:4,amount:10,maxAmt:10,regenT:0,scale:1,rich:1};g.state.iron=[ore];
 const miners=[g.spawnUnit('worker',u.x-3,u.z,0),g.spawnUnit('worker',u.x+3,u.z,0)];
 for(const miner of miners)Object.assign(miner,{job:'iron',jobLock:true,order:'gather',node:ore});
 const see=()=>lookedAt(g,u,{x:u.x,y:4.8,z:u.z},0,0);
 const full=see();
 assert.equal(full.id,ore.id);assert.equal(full.can,false);assert.match(full.word,/all iron mining places/i);
 let began=false;
 assert.equal(doDeed(g,u,full,()=>{began=true;}),false);assert.equal(began,false);
 miners[0].order='hold';miners[0].node=null;
 const open=see();
 assert.equal(open.can,true);assert.equal(open.word,'Mine iron');
 assert.equal(doDeed(g,u,open,()=>{began=true;}),true);assert.equal(began,true);
 assert.equal(u.node,ore);assert.equal(miners[1].node,ore);
});
test('first-person Iron help keeps a paid sled maker and takes an actually spare resident',()=>{
 const {g,u:paid,hall}=fixture();g.tribe(0).age=2;
 assert.ok(beginHaulageWork(g,'sled',0,hall.id,paid.id));paid.haulageWork.progress=17;
 const caller=g.spawnUnit('worker',paid.x+2,paid.z,0),miner=g.spawnUnit('worker',paid.x+4,paid.z,0);
 delete caller.maturesAt;delete miner.maturesAt;
 const ore={id:g.id(),kind:'iron',x:caller.x,z:caller.z-2,y:4,amount:10,maxAmt:10,regenT:0,scale:1,rich:1};g.state.iron=[ore];
 Object.assign(miner,{job:'iron',jobLock:true,order:'gather',node:ore});
 const guard=g.spawnUnit('worker',caller.x-2,caller.z,0);
 delete guard.maturesAt;Object.assign(guard,{order:'hold',standingGuard:true});
 const work=g.state.haulageProjects[0],wood=g.tribe(0).wood;
 const seen={deed:'mine',word:'Mine iron',can:true,id:ore.id,node:ore};
 const refused=callHands(g,caller,seen);
 assert.equal(work.actorId,paid.id,'an active paid resident is not spare');
 assert.equal(refused,0);
 const spare=g.spawnUnit('worker',caller.x+1,caller.z,0);
 spare.order='idle';delete spare.maturesAt;
 assert.equal(callHands(g,caller,seen),1);
 assert.equal(spare.node,ore);assert.equal(miner.node,ore);
 assert.equal(guard.standingGuard,true);assert.equal(guard.order,'hold');
 assert.equal(callHands(g,caller,seen),0,'the old prompt cannot authorize another helper');
 assert.equal(work.actorId,paid.id);assert.equal(paid.haulageWork.progress,17);
 assert.equal(g.tribe(0).wood,wood);
 const restored=decodeGame(encodeGame(g));
 assert.equal(restored.state.haulageProjects[0].actorId,paid.id);
 assert.equal(restored.state.units.find(u=>u.id===paid.id).haulageWork.progress,17);
});
test('incapacitated residents reject land orders with a reason and bounded diagnostics',()=>{
 const {g,u}=fixture();u.hp=0;u.order='hold';assert.equal(acceptWorkerCommand(g,u,'assign:wood'),false);assert.equal(u.order,'hold');
 assert.match(u.workReason,/incapacitated/);
 for(let i=0;i<150;i++)acceptWorkerCommand(g,u,'gather');
 const d=commandDiagnostics(g);assert.equal(d.attempted,151);assert.equal(d.rejected,151);
 assert.equal(d.outcomes.length,COMMAND_RULES.recentOutcomeLimit);
 d.outcomes.length=0;assert.equal(commandDiagnostics(g).outcomes.length,COMMAND_RULES.recentOutcomeLimit);
});
test('starting a new world clears command assessments from the preceding session',()=>{
 const {g,u}=fixture();acceptWorkerCommand(g,u,'gather');assert.equal(commandDiagnostics(g).attempted,1);
 g.reset(123456);assert.equal(commandDiagnostics(g).attempted,0);
});
