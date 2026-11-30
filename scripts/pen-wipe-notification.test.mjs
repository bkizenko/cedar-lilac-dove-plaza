import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {penWelfareWarnings} from '../src/game/penWelfare.ts';
function fixture(){
 const g=new Game();g.reset(42,2);g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 for(const k of ['trees','forage','stones','fish','wildlife'])if(Array.isArray(g.state[k]))g.state[k].length=0;
 g.vision.fill(2);g.state.time=100;
 const w=g.state.units.find(u=>u.team===0&&u.type==='worker');
 const pen=g.makeBld('pen',w.x+12,w.z,0);g.state.buildings.push(pen);g.rebuildWalk();
 g.state.livestock=[];
 for(let i=0;i<3;i++)g.state.livestock.push({id:g.id(),species:'goat',team:0,pen:pen.id,x:pen.x+i*.5,y:4,z:pen.z,facing:0,vx:0,vz:0,wanderT:0,hp:20,maxHp:20,fly:0,scale:1,sex:i%2?'male':'female',born:0,tamedAt:0,hunger:10,milk:0,pregnancy:0});
 g.state.paused=false;
 return {g,pen,herd:g.state.livestock};
}
const lines=g=>(g.state.lifeHistory||[]).filter(r=>r.text.startsWith('[Herd]')).map(r=>r.text);
test('a starving pen that loses every animal raises a clear whole-herd notification',()=>{
 const {g,herd}=fixture();
 for(const a of herd){a.hunger=100;a.hp=.001;}
 g.step(.2);
 assert.ok(herd.every(a=>a.hp<=0),'precondition: the whole pen died');
 const l=lines(g);assert.equal(l.length,1,JSON.stringify(l));
 assert.match(l[0],/whole herd.*3 goats.*died of hunger/);
 assert.match(g.state.banner,/3 goats.*hunger/);
});
test('a thirsty pen reports thirst as the cause',()=>{
 const {g,herd}=fixture();g.state.survivalVersion=1;
 for(const a of herd){a.thirstSeconds=5000;a.hunger=100;a.hp=.001;}
 g.step(.2);
 assert.ok(herd.every(a=>a.hp<=0));
 assert.match(lines(g).join('|'),/died of thirst/);
});
test('a partial loss names the number lost, not the whole herd',()=>{
 const {g,herd}=fixture();
 herd[0].hunger=100;herd[0].hp=.001;g.step(.2);
 assert.match(lines(g)[0],/^\[Herd\] 1 goat in the pen died of hunger/);
});
test('a hungry pen with no stored feed warns before anything dies',()=>{
 const {g,pen,herd}=fixture();
 pen.pasture={condition:0,feed:0,care:1};
 herd[0].hunger=55;
 const w=penWelfareWarnings(g);assert.ok(w.some(x=>x.kind==='feed'&&/no feed for the pen/.test(x.text)),JSON.stringify(w));
 for(let i=0;i<40;i++)g.step(.2);
 assert.ok(herd.every(a=>a.hp>0));
 assert.match(lines(g).join('|'),/no feed for the pen/);
});
test('a pen lost while animals live releases them with a notification',()=>{
 const {g,pen,herd}=fixture();
 g.state.buildings=g.state.buildings.filter(b=>b!==pen);
 g.step(.2);
 assert.match(lines(g).join('|'),/got loose when the pen was lost/);
});
