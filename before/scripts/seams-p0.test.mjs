// P0 seams (claude/DESIGN-discovery-and-empire-abstraction.md): optional state.methods / state.realm / boat planId,
// load-time sanitizers, extension registry. Old saves load unchanged; new optional fields round-trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registerTickHook,unregisterExtension,registeredExtensions,runStateSanitizers} from '../src/game/extensions.ts';
import {SKILL_IDS,SKILL_SPECS} from '../src/game/skills.ts';
import {sanitizeBoatPlanIds} from '../src/game/ships/index.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();return g;};
const roundTrip=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));

test('old save without the new fields loads unchanged',()=>{
 const g=fresh();assert.equal(g.state.methods,undefined);assert.equal(g.state.realm,undefined);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 assert.ok(!('methods' in raw.state)&&!('realm' in raw.state));
 const back=roundTrip(g),again=JSON.parse(JSON.stringify(encodeGame(back)));
 assert.equal(back.state.methods,undefined);assert.equal(back.state.realm,undefined);
 assert.deepEqual(Object.keys(again.state).sort(),Object.keys(raw.state).sort(),'no state keys added or lost');
 for(const k of ['seed','tribes','units','buildings','boats','governance'])assert.deepEqual(again.state[k],raw.state[k],k);
 for(const b of back.state.boats||[])assert.equal(b.planId,undefined);
});

test('registered sanitizers and skill id',()=>{
 const r=registeredExtensions();for(const id of ['methods:schema','realm:schema','ships:planId'])assert.ok(r.sanitizers.includes(id),id);
 assert.ok(SKILL_IDS.includes('shipwright'));assert.equal(SKILL_SPECS.shipwright.label,'Shipwright');
 assert.equal(SKILL_IDS.indexOf('fighting'),19,'existing skill indices (aptitude hashes) unchanged');
});

test('new-game options switch the records on; default stays off',()=>{
 const on=fresh({methodsVersion:1,realmVersion:1});
 assert.deepEqual(on.state.methods,{version:1,teams:{},problems:[],bounties:[]});
 assert.equal(on.state.realm.version,1);assert.equal(on.state.realm.nextId,1);
 const off=fresh({methodsVersion:0});assert.equal(off.state.methods,undefined);assert.equal(off.state.realm,undefined);
});

test('a save with the new optional fields round-trips exactly',()=>{
 const g=fresh();const unit=g.state.units.find(u=>u.team===0&&u.hp>0);
 const hall=g.state.buildings.find(b=>b.type==='townhall');
 g.state.methods={version:1,teams:{'0':{'metal.ironSmelting':{v:1,stage:'trial',insight:.75,ceiling:1,trials:2,failures:1,holders:[unit.id],provenance:[{kind:'experimented',summary:'two batches at the kiln',at:1}],firstAt:0,lastPractisedAt:Math.min(5,g.state.time)}}},problems:['ships keep sinking'],bounties:[{id:1,team:0,target:{family:'hull'},escrow:{wood:10,cordage:2},postedAt:0}]};
 g.state.realm={version:1,regions:hall?[{id:1,seatHallId:hall.id,hallIds:[hall.id],name:'Home'}]:[],policies:[{v:1,scope:{kind:'realm'},paused:false,stance:'grow',weights:{food:.4,build:.2,defence:.1,trade:.1,craft:.1,learn:.1},reserves:{wood:20},foodSeasons:1,exports:[],spendCap:{wood:50},allow:{build:false,levy:false,foreignTrade:false,trials:true},threat:'ask'}],
  orders:[{id:2,scope:{kind:'realm'},when:{k:'foodSeasonsBelow',n:1},then:{k:'alert',severity:'decision'},cooldownSeconds:60,enabled:true,fired:0}],
  reports:[{id:3,at:0,scope:{kind:'realm'},severity:'info',cause:'test',text:'Seams installed.',jump:{x:0,z:0},orderId:2}],ledgers:[],routes:[],transfers:[],nextId:4};
 for(const b of g.state.boats||[])b.planId='legacy.riverboat';
 const before=JSON.parse(JSON.stringify(encodeGame(g))).state,back=roundTrip(g);
 assert.deepEqual(back.state.methods,before.methods);
 assert.deepEqual(back.state.realm,before.realm);
 assert.deepEqual(back.state.boats,before.boats);
});

test('malformed optional records are repaired or dropped, never a load failure',()=>{
 const g=fresh();const live=g.state.units.find(u=>u.hp>0).id;
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 raw.state.methods={version:1,teams:{'0':{'metal.ironSmelting':{v:1,stage:'working',insight:7,ceiling:-1,trials:1,failures:9,holders:[live,live,987654321],provenance:[{kind:'bogus',summary:'x'}],firstAt:-5,lastPractisedAt:1e12},'bad stage':{v:1,stage:'working'},'x.y':{v:1,stage:'nope'}},'99':{}},problems:['a','b','c','d'],bounties:[{id:0}]};
 raw.state.realm={version:1,regions:[{id:1,seatHallId:987654321,hallIds:[],name:'Gone'}],policies:[{v:1,scope:{kind:'region',regionId:1}}],orders:[],reports:[{id:5,at:0,scope:{kind:'realm'},severity:'info',cause:'c',text:'t',jump:{x:1,z:2}}],ledgers:[{v:1,hallId:987654321,team:0}],routes:[],transfers:[],nextId:-3};
 const back=decodeGame(raw),m=back.state.methods.teams['0']['metal.ironSmelting'];
 assert.deepEqual(Object.keys(back.state.methods.teams),['0']);assert.deepEqual(Object.keys(back.state.methods.teams['0']),['metal.ironSmelting']);
 assert.equal(m.insight,1);assert.equal(m.ceiling,0);assert.equal(m.failures,1);assert.deepEqual(m.holders,[live]);assert.deepEqual(m.provenance,[]);assert.equal(m.firstAt,0);assert.ok(m.lastPractisedAt<=back.state.time);
 assert.deepEqual(back.state.methods.problems,['a','b','c']);assert.deepEqual(back.state.methods.bounties,[]);
 assert.deepEqual(back.state.realm.regions,[]);assert.deepEqual(back.state.realm.policies,[]);assert.deepEqual(back.state.realm.ledgers,[]);
 assert.equal(back.state.realm.reports.length,1);assert.equal(back.state.realm.nextId,6);
 const wrong=JSON.parse(JSON.stringify(encodeGame(g)));wrong.state.methods={version:2};wrong.state.realm='junk';
 const off=decodeGame(wrong);assert.equal(off.state.methods,undefined);assert.equal(off.state.realm,undefined);
 const s={boats:[{planId:'ok.plan'},{planId:''},{planId:42},{}]};sanitizeBoatPlanIds(s);
 assert.deepEqual(s.boats.map(b=>b.planId),[undefined,undefined,undefined,undefined],'SHP2: an unknown plan id is dropped like a malformed one');
 runStateSanitizers({});// absent everything: no throw
});

test('tick hook registry runs during step and is a no-op once removed',()=>{
 const g=fresh();let calls=0,seen=0;registerTickHook('test:p0',(game,dt)=>{calls++;seen+=dt;assert.equal(game,g);});
 try{g.state.paused=false;g.step(.1);g.step(.1);assert.ok(calls>=1&&seen>0);}finally{unregisterExtension('test:p0');}
 const n=calls;g.step(.1);assert.equal(calls,n);
});
