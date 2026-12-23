import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {WORK_TOOLS,toolClassFor,miningTimeFactor} from '../src/game/workTools.ts';

const advance=(g,until,seconds=300)=>{
 const end=g.state.time+seconds;g.state.paused=false;
 while(!until()&&g.state.time<end){g.step(.2);assert.deepEqual(g.simulationErrors,[]);assert.ok(!g.state.ended);}
 assert.ok(until(),'native miner did not reach the expected physical event at '+g.state.time);
};
function mineFixture(kind,team){
 const f=nativeDairyVillage(),g=decodeGame(f.save);
 const t=g.tribe(team),workers=g.state.units.filter(u=>u.team===team&&u.type==='worker'&&!u.maturesAt);
 const pair=workers.flatMap(u=>g.state[kind].filter(n=>n.amount>=5&&g.workBoard.connected(g,u.x,u.z,n.x,n.z)).map(n=>({u,n,d:Math.hypot(u.x-n.x,u.z-n.z)}))).sort((a,b)=>a.d-b.d)[0];
 assert.ok(pair,'actual reachable generated ore');
 for(const p of g.state.units){g.interruptMission(p);p.order='hold';p.jobLock=true;p.selected=false;p.target=null;p.node=null;p.carry=0;}
 // Opening fixture grants one already-crafted tool, not ore. The actual node,
 // movement, resource removal, inventory issue and wear are native.
 const {u,n}=pair;const good=kind==='copper'?'copperOre':'ironOre';
 t.items={...t.items,[good]:0,stonePick:1};t.age=Math.max(t.age,kind==='iron'?2:1);
 if(kind==='iron')t.ironMetallurgyVersion=1; // opt this scenario into the finite ore chain, not the legacy instant-metal model
 else t.copperMetallurgyVersion=1;
 if(team===0)g.state.age=t.age;
 u.jobLock=false;
 if(team===0){u.selected=true;g.issueGather(n);}
 else{u.job=kind;u.jobLock=true;u.order='gather';u.node=n;u.tx=n.x;u.tz=n.z;}
 return {g,u,n,t,good};
}
for(const [kind,team]of [['copper',0],['iron',1]])test(`team ${team} ${kind}: native ore miner physically draws and wears one pick from own stock, with finite ore and strict reload`,()=>{
 let {g,u,n,t,good}=mineFixture(kind,team);const id=u.id,nodeId=n.id,initial=n.amount;
 advance(g,()=>((u.itemCargo?.[good]??0)+(t.items?.[good]??0))>0);
 assert.equal(t.items.stonePick,0,'one issued pick withdrawn from owning society');
 const held=u.workTools?.pickaxe;assert.equal(held?.id,'stonePick','same actual miner holds the tool');
 assert.ok(held.left>0&&held.left<WORK_TOOLS.stonePick.lifeSeconds,'mining consumes real tool life');
 assert.ok(Math.abs(initial-n.amount-(u.itemCargo?.[good]??0)-(t.items?.[good]??0))<1e-8,'ore removed equals cargo and delivered stock');
 const raw=encodeGame(g);validateGameSave(raw);g=decodeGame(raw);u=g.state.units.find(p=>p.id===id);n=g.state[kind].find(p=>p.id===nodeId);t=g.tribe(team);
 assert.deepEqual(u.workTools.pickaxe,held);assert.equal(t.items.stonePick,0);
 const carried=Number(u.itemCargo?.[good]??0),delivered=t.items?.[good]??0;
 advance(g,()=>((t.items?.[good]??0)>delivered)||((u.itemCargo?.[good]??0)>carried));
 assert.equal(t.items.stonePick,0,'reload does not pay twice');assert.ok(u.workTools.pickaxe.left<=held.left);
 const atMine=u.workTools.pickaxe.left;
 if(team===0){g.clearSelect();u.selected=true;g.soundRecall();}
 else{u.node=null;u.order='return';u.recalled=true;}
 advance(g,()=>((t.items?.[good]??0)>0));
 assert.ok(Math.abs(initial-n.amount-(u.itemCargo?.[good]??0)-(t.items?.[good]??0))<1e-8,'actual delivered ore remains conserved');
 assert.equal(u.workTools.pickaxe.left,atMine,'walking home does not wear the pick');
 console.log(JSON.stringify({kind,team,pick:u.workTools.pickaxe,oreRemoved:initial-n.amount,cargo:u.itemCargo?.[good]??0,stock:t.items?.[good]??0}));
});
test('only actual hard mineral nodes qualify; the stone hand-mining penalty is unchanged and other gathering unaffected',()=>{
 for(const kind of ['copper','iron','gold','tin','silverLead','coal','marble'])assert.equal(toolClassFor(kind,{kind}),'pickaxe');
 for(const kind of ['forage','brine','sand','hemp','resinPine','woad','murex'])assert.equal(toolClassFor('food',{kind}),null);
 assert.equal(miningTimeFactor('copper',{kind:'copper'}),1);assert.equal(miningTimeFactor('iron',{kind:'iron'}),1);
});
