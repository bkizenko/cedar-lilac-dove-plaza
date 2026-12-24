import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {serveBatchOrders} from '../src/game/batchOrders.ts';
import {hidePreparation} from '../src/game/hidePreparation.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {productionAI} from '../src/game/production.ts';

let game;
function fixture(){
 if(!game){game=new Game();game.reset(42,14,{size:1040,layout:'pangaea'});game.enterIsland();}
 const g=game;g.world.heights.fill(4);g.vision.fill(2);
 Object.assign(g.world,{rivers:[],waterHeights:undefined,waterBodies:[],features:[]});
 Object.assign(g.state,{communities:[],buildings:[],units:[],time:g.state.time+500,weather:'clear',autoWorkEnabled:false,production:undefined,batchOrders:[],buildingStores:undefined});
 const t=g.tribe(0);
 Object.assign(t,{items:{rawHide:3,skinClothes:2},wood:10,food:300,foodLots:{provisions:300}});t.survival.waterLiters=12;
 function add(type,x,z=0,team=0){const b=g.makeBld(type,x,z,team);g.state.buildings.push(b);return b;}
 const hall=add('townhall',0),yard=add('butcher',12),rack=add('dryrack',-10),tanner=add('tanner',0,11);
 const food=g.spawnUnit('worker',6,1,0);Object.assign(food,{foodRole:true,order:'idle'});
 const u=g.spawnUnit('worker',6,0,0);Object.assign(u,{order:'hold',homeHall:hall.id});
 g.rebuildWalk();return {g,u,t,food,yard,rack,tanner,add};
}
function orderAndFinish({g,u,yard,food},recipe){
 const row=hidePreparation(g,yard,recipe);
 assert.ok(row.command,row.issue);assert.equal(applyEngineCommand(g,row.command).accepted,true);
 assert.equal(hidePreparation(g,yard,recipe).command,null);
 assert.equal(g.state.batchOrders.length,1);
 for(let i=0;i<2600&&(g.state.batchOrders.length||u.productionProjectId);i++){
  g.state.time+=.2;g.navBudget=15;serveBatchOrders(g);
  if(u.productionProjectId)productionAI(g,u,.2);
  assert.equal(food.productionProjectId,undefined);
 }
 assert.equal(g.state.batchOrders.length,0,JSON.stringify(g.state.production?.projects));
 const projects=g.state.production.projects;
 assert.ok(projects.every(p=>p.phase==='complete'));return projects.map(p=>p.recipe);
}
test('one skin order cleans and dries a real hide with no duplicate slot fill',()=>{
 const f=fixture();
 assert.deepEqual(orderAndFinish(f,'drySkin'),['fleshHide','drySkin']);
 assert.equal(f.t.items.rawHide,2);assert.equal(f.t.items.cleanHide,0);assert.equal(f.t.items.driedSkin,1);
 assert.equal(f.t.wood,10);assert.equal(f.t.survival.waterLiters,12);
});
test('one leather order uses real bark, water and work then reuses the spare tannin',()=>{
 const f=fixture();
 assert.match(hidePreparation(f.g,f.yard,'tanHide').cost,/1 raw hide · 1 log · 4 L water/);
 const first=['fleshHide','extractTannin','tanHide'];
 assert.deepEqual(orderAndFinish(f,'tanHide'),first);
 assert.equal(f.t.items.leather,1);assert.equal(f.t.items.tannin,1);assert.equal(f.t.wood,9);assert.equal(f.t.survival.waterLiters,8);
 assert.match(hidePreparation(f.g,f.yard,'tanHide').cost,/1 tannin · 2 L water/);
 assert.deepEqual(orderAndFinish(f,'tanHide'),[...first,'fleshHide','tanHide']);
 assert.equal(f.t.items.rawHide,1);assert.equal(f.t.items.leather,2);assert.equal(f.t.items.tannin,0);assert.equal(f.t.wood,9);assert.equal(f.t.survival.waterLiters,6);
});
test('requirements prevent a dead-end shortcut and protect standing orders and other towns',()=>{
 const {g,yard,t,rack,tanner,add}=fixture();
 const dry=()=>hidePreparation(g,yard,'drySkin'),tan=()=>hidePreparation(g,yard,'tanHide');
 t.survival.waterLiters=3;assert.equal(tan().command,null);
 t.survival.waterLiters=12;t.wood=0;assert.equal(tan().command,null);
 t.wood=5;t.items.rawHide=0;assert.equal(tan().command,null);t.items.cleanHide=1;assert.ok(tan().command);
 const plan={recipe:'tanHide',site:tanner.id,plan:{mode:'continuous',amount:1,priority:2}};
 g.state.batchOrders.push(plan);assert.equal(tan().command,null);assert.deepEqual(g.state.batchOrders,[plan]);
 rack.hp=0;add('dryrack',20,0,1);add('townhall',110);add('dryrack',94);assert.equal(dry().command,null);assert.match(dry().issue,/drying rack/);
});
