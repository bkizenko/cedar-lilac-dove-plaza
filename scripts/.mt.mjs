// Society mind in a running world: the town wall ring closes section by section (player Auto and a rival), fields come as blocks, the report explains, old worlds are untouched.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS,newWorldArgs,defaultStartOptions} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {mindReport,apparentAim,ringStatus,reviewMind,planRing,layFieldBlock,fieldsOf,fieldArea,mindReserved,hallOf} from '../src/game/mind/index.ts';
import {ringContiguity} from '../src/game/mind/ring.ts';
import {plotArea} from '../src/game/plots.ts';
import {autoGrowthWants} from '../src/game/autoGrowth.ts';

/** A settled town on open level ground: hall, five huts and a hearth, adults, timber. `team` 0 = the player with Auto work on. */
function town(team=0,mind=true){
 const flags={...FULL_HEARTHWILD_FLAGS};if(!mind)delete flags.mindVersion;
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...flags});g.enterIsland();g.setAutoWork(true);
 const c=g.campOf(team),cx=Math.round(c.x/4)*4,cz=Math.round(c.z/4)*4;
 g.world.heights.fill(4);g.state.weather='clear';g.vision.fill(2);
 const far=n=>Math.hypot(n.x-cx,n.z-cz)>90;
 g.state.trees=g.state.trees.filter(far);g.state.stones=g.state.stones.filter(far);g.state.forage=g.state.forage.filter(far);
 g.state.buildings=g.state.buildings.filter(b=>Math.hypot(b.x-cx,b.z-cz)>120);
 const put=(type,dx,dz)=>{const b=g.makeBld(type,cx+dx,cz+dz,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 put('townhall',0,0);put('hearth',10,-8);for(const [dx,dz] of [[-12,-6],[-12,6],[12,6],[0,14],[0,-16]])put('hut',dx,dz);
 g.state.units=g.state.units.filter(u=>u.team!==team||Math.hypot(u.x-cx,u.z-cz)<60);
 for(let i=g.popNow(team);i<14;i++){const u=g.spawnUnit('worker',cx-5+i%5*2,cz+5+Math.floor(i/5)*2,team);u.ageT=40000;}
 const t=g.tribe(team);t.stoneStage=2;t.food=6000;t.wood=900;t.stone=100;t.seeds=80;if(!t.cultivated?.length)t.cultivated=['grain'];
 g.state.walkDirty=true;g.rebuildWalk();
 return{g,cx,cz,team};
}
const run=(g,seconds,until)=>{for(let s=0;s<seconds;s+=.25){g.step(.25);if(until&&Math.round(s*4)%40===0&&until())return true;}return until?until():true;};
const walls=(g,team)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['palisade','gate','stonewall'].includes(b.type));

test('New game carries mindVersion 1; a world without it has no mind state and the old practice want',()=>{
 assert.equal(newWorldArgs(defaultStartOptions('new')).request.mindVersion,1);
 const {g}=town(0,false);assert.equal(g.state.mind,undefined);assert.equal(mindReserved(g,0,0,0,'hut'),false);
 const classic=new Game();classic.reset(7,21,{});assert.equal(classic.state.mind,undefined);
});

test('player Auto: the wall ring closes to 1, sections join edge to edge, gates come first, and the hall still reaches the outside',()=>{
 const {g,cx,cz}=town(0);
 const closed=()=>{const r=g.state.mind.teams[0]?.ring;return !!r&&ringStatus(g,0,r).closed>=1;};
 let sawGatesFirst=null;
 const watch=()=>{const r=g.state.mind.teams[0]?.ring;if(r&&sawGatesFirst===null){const w=walls(g,0);if(w.some(b=>b.type!=='gate'))sawGatesFirst=w.filter(b=>b.type==='gate'&&g.finished(b)).length===r.cells.filter(c=>c.k==='g').length;}return closed();};
 assert.ok(run(g,1500,watch),`ring did not close: ${JSON.stringify(g.state.mind.teams[0]?.ring&&ringStatus(g,0,g.state.mind.teams[0].ring))}`);
 const ring=g.state.mind.teams[0].ring,rs=ringStatus(g,0,ring);
 assert.equal(rs.closed,1);assert.equal(rs.contiguous,1);assert.ok(rs.gates>=2&&rs.gatesBuilt===rs.gates);
 assert.equal(sawGatesFirst,true,'every gate stood before the first wall section');
 assert.equal(ringContiguity(ring.cells),1,'adjacent, not scattered');
 const onLine=new Set(ring.cells.map(c=>`${c.x},${c.z}`));
 for(const b of walls(g,0))assert.ok(onLine.has(`${b.x},${b.z}`),`a section off the ring at ${b.x-cx},${b.z-cz}`);
 g.rebuildWalk();{const n=Math.sqrt(g.walk.length),c=g.world.size/n,L=g.workBoard.labelsFor(g),a=(x,z)=>L[Math.floor((z+g.world.size/2)/c)*n+Math.floor((x+g.world.size/2)/c)];const rows=[];for(let z=cz-44;z<=cz+44;z+=c)rows.push(Array.from({length:Math.ceil(120/c)},(_,i)=>String(a(cx-44+i*c,z)).padStart(2)).join(''));console.log('MAP\n'+rows.join('\n')+'\nhall '+JSON.stringify(g.state.buildings.filter(b=>b.type==='townhall'||b.type==='gate').map(b=>[b.type,b.x-cx,b.z-cz,b.w,b.d,b.gateOpen,b.gateMode,b.team])));}
 g.rebuildWalk();assert.ok(g.workBoard.connected(g,cx,cz+4,cx+70,cz),'people can still walk out through a gate');
 const rep=mindReport(g,0);assert.ok(rep.goals.find(x=>x.goal==='secure').satisfaction>=.5);
 // save round trip keeps the plan
 const back=decodeGame(encodeGame(g));assert.deepEqual(back.state.mind.teams[0].ring.cells.length,ring.cells.length);
});

test('a rival tribe walls its village by the same mind, through its own construction path, and bends the line round a late building',()=>{
 const base=town(0),rival=base.g.state.tribes.find(t=>t&&t.id!==0&&t.id!==3&&t.alive);assert.ok(rival);
 const {g,cx,cz}=town(rival.id);
 // a well laid across the line after the wall is begun: the line is moved round it, not left open
 let well=false;
 const t=g.tribe(rival.id);
 const closed=()=>{const r0=g.state.mind.teams[rival.id]?.ring;if(r0?.started&&!well){well=true;const c=r0.cells.filter(c=>c.k==='w'&&!g.state.buildings.some(b=>b.x===c.x&&b.z===c.z)).pop();const b=g.makeBld('well',c.x+1,c.z+1,rival.id);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;}
  t.wood=Math.max(t.wood,400);t.food=Math.max(t.food,3000);const r=g.state.mind.teams[rival.id]?.ring;return !!r&&ringStatus(g,rival.id,r).closed>=.9;};
 // nine tenths within the time: a rival builds one section at a time between its other works (rivalCanInvest), so the last few can lag
 assert.ok(run(g,2400,closed),`rival ring did not close: ${JSON.stringify(g.state.mind.teams[rival.id]?.ring&&ringStatus(g,rival.id,g.state.mind.teams[rival.id].ring))} agenda ${JSON.stringify(g.state.mind.teams[rival.id]?.agenda)}`);
 const rs=ringStatus(g,rival.id,g.state.mind.teams[rival.id].ring);assert.equal(rs.contiguous,1);assert.ok(rs.gatesBuilt>=2);assert.ok(well,'the obstacle was placed');
 // what the player can tell comes only from reports of what was seen
 assert.equal(apparentAim(g,0,rival.id),null,'nothing seen, nothing told');
 for(const b of walls(g,rival.id).slice(0,12))(g.state.structureReports??=[]).push({version:1,observer:0,witnessId:1,observedAt:g.state.time,active:true,site:{id:b.id,type:b.type,team:b.team,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,hp:b.hp,maxHp:b.maxHp},defenders:0,defensePower:0});
 assert.match(apparentAim(g,0,rival.id).aim,/securing their town/);
});

test('fields are laid as blocks: few large fields, each new plot joins a standing field',()=>{
 const {g,cx,cz}=town(0),hall=hallOf(g,0);
 let added=0;for(let i=0;i<12&&added<14;i++){const n=layFieldBlock(g,0,hall,14-added);if(!n)break;added+=n;for(const b of fieldsOf(g,0))b.build=1;}
 const f=fieldsOf(g,0),area=fieldArea(g,0);
 assert.ok(area>=12,`area ${area}`);assert.ok(f.length<=3,`${f.length} fields for ${area} plots`);assert.ok(area/f.length>=4,'mean field of four plots or more');
 assert.ok(f.some(b=>plotArea(b)>=9),'a full-size field');
 // every field touches another (one block), and none sits on the town
 const touch=(a,b)=>Math.abs(a.x-b.x)<=(a.w+b.w)/2+.1&&Math.abs(a.z-b.z)<=(a.d+b.d)/2+.1;
 for(const a of f)if(f.length>1)assert.ok(f.some(b=>b!==a&&touch(a,b)),'a stray field');
 for(const a of f)assert.ok(Math.hypot(a.x-cx,a.z-cz)>=20);
 // seed is really paid: 4 a plot
 assert.equal(g.tribe(0).seeds,80-4*area);
});

test('report: aim, projects with measured progress, one-line reasons; a hungry society drops the wall',()=>{
 const {g}=town(0);reviewMind(g,0);
 const r=mindReport(g,0);assert.ok(r.aim&&r.standing&&r.projects.length>=1&&r.projects.length<=3);
 for(const p of r.projects){assert.ok(p.progress>=0&&p.progress<=1);assert.ok(p.reason.length>3&&p.progressText.length>1);}
 assert.equal(r.goals.length,7);
 g.tribe(0).food=5;for(const k of Object.keys(g.tribe(0).foodLots||{}))g.tribe(0).foodLots[k]=0;
 const agenda=reviewMind(g,0);assert.ok(!agenda.some(c=>c.id==='enclose'),'no wall while the people starve');
 assert.match(mindReport(g,0).aim,/^Survive/);
});

test('blocked field expansion still allows an adjacent plot with four seeds',()=>{
 const {g}=town(0),hall=hallOf(g,0);
 assert.equal(layFieldBlock(g,0,hall,1),1);
 const first=fieldsOf(g,0)[0];first.build=1;g.tribe(0).seeds=4;
 const check=g.placementIssue.bind(g);
 g.placementIssue=(kind,x,z,team,size,ignore,...rest)=>kind==='farm'&&ignore===first.id?'blocked':check(kind,x,z,team,size,ignore,...rest);
 assert.equal(layFieldBlock(g,0,hall,1),1);
 assert.equal(g.tribe(0).seeds,0);
 const second=fieldsOf(g,0)[1];
 assert.ok(Math.abs(first.x-second.x)<=first.w+.1&&Math.abs(first.z-second.z)<=first.d+.1);
});
