import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {wardrobe} from '../src/game/hideClothing.ts';
import {householdOrder} from '../src/game/householdOrders.ts';
import {hideAllocation} from '../src/game/clothingGuide.ts';
import {tickAutoClothing} from '../src/game/autoClothing.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {campAnchor} from '../src/game/campAnchor.ts';
const start=g=>applyEngineCommand(g,{kind:'outfit-village',enabled:true});
function world(){
 const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();
 const h=campAnchor(g,0);
 for(const type of ['hearth','tailor']){
  const at=g.findOpenSpot(h.x+15,h.z,type,0),b=g.makeBld(type,at.x,at.z,0);
  g.state.buildings.push(b);g.rebuildWalk();
 }
 g.setAutoWork(false);const t=g.tribe(0);Object.assign(t,{items:{},food:500,foodLots:{provisions:500}});
 const people=g.state.units.filter(u=>u.team===0&&u.type==='worker');
 for(const u of people){u.selected=false;u.order='idle';u.jobLock=false;u.garment={item:'skinClothes',condition:1};}
 delete people[0].garment;
 return {g,t,people};
}
test('Clothe village lasts across reload, sews from exactly two raw hides and dresses a real worker',()=>{
 const {g,t,people}=world();t.items.rawHide=2;
 assert.equal(isEngineDispatchCommand({kind:'outfit-village',enabled:1}),false);
 assert.ok(start(g).accepted);assert.equal(wardrobe(g).need,1);
 const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.equal(copy.state.outfitVillage,true);assert.equal(copy.state.autoWorkEnabled,false);
 const u=copy.state.units.find(p=>p.id===people[0].id);
 for(let i=0;i<1250&&copy.state.outfitVillage;i++){copy.state.paused=false;copy.step(.2);}
 assert.equal(u.garment?.item,'skinClothes',JSON.stringify([wardrobe(copy),u.order,u.workReason,copy.state.production?.projects.map(p=>[p.recipe,p.phase,p.blockedReason])]));
 assert.equal(copy.tribe(0).items.rawHide??0,0);
 assert.equal(copy.state.outfitVillage,undefined);assert.equal(copy.state.autoWorkEnabled,false);
});
test('prepared and raw hides cannot be double-counted, and a single order can be stopped',()=>{
 const {g,t,people}=world();t.items={rawHide:1,driedSkin:1,leather:1,cleanHide:1};
 assert.equal(hideAllocation(g,0,-10).simpleSets,0);
 t.items.driedSkin=2;
 assert.equal(householdOrder(g,'skinClothes').steps[0].recipe,'sewSkinClothes');
 for(const u of people)u.jobLock=true;
 start(g);tickAutoClothing(g);
 assert.equal(wardrobe(g).sewing,0);assert.equal(t.items.driedSkin,2);
 assert.ok(applyEngineCommand(g,{kind:'outfit-village',enabled:false}).accepted);
 assert.equal(g.state.outfitVillage,undefined);
});
