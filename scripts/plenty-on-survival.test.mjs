// The owner's game of December 24, 12:07: thousands of food in the house, and nobody cut wood, dug stone, made weapons or built a wall. A real new world on the hard settings,
// a village of sixteen with 3,000 food, once ready to eat and once raw grain, left to Auto for three quarters of a season.
import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {coreStartOptions,defaultStartOptions,newWorldArgs}=await import('../src/game/startOptions.ts');
function live(difficulty,kind,team,seconds){
 const old=Math.random;let seed=7;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
 try{
  const g=new Game();g.reset(2005,21,newWorldArgs({...coreStartOptions(defaultStartOptions()),difficulty}).request);g.state.difficulty=difficulty;g.enterIsland();g.setAutoWork(true);g.state.fullAutonomy=true;
  const t=g.tribe(team),c=g.campOf(team),put=type=>{const p=g.findOpenSpot(c.x,c.z,type,team);if(!p)return;const b=g.makeBld(type,p.x,p.z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);};
  if(!g.state.buildings.some(b=>b.team===team&&b.type==='townhall'))put('townhall');t.stoneStage??={hearth:1,hut:1};for(const type of ['hearth','warehouse','hut'])put(type);g.rebuildWalk();
  for(let i=g.popNow(team);i<16;i++){const u=g.spawnUnit('worker',c.x+i%4,c.z+(i>>2),team);u.order='idle';u.ageT=40000;}
  const fill=()=>{t.food=3000;t.foodLots={[kind]:3000};};fill();t.wood=20;t.stone=0;
  const weapons=()=>t.spears+t.bows+(t.blades||0)+g.state.units.filter(u=>u.team===team&&u.hp>0&&u.militia).length,had=weapons(),stood=g.state.buildings.filter(b=>b.team===team&&b.hp>0).length;
  let work=0,all=0,dug=0,was=0;const end=g.state.time+seconds;
  while(g.state.time<end){if(g.state.encounter)g.state.encounter=undefined;g.state.paused=false;const at=g.state.time;g.step(1/3);const dt=g.state.time-at;if(t.food<2900)fill();if(t.stone>was)dug+=t.stone-was;was=t.stone;
   for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type!=='leader'&&!(u.maturesAt>g.state.time)){all+=dt;if(['wood','stone','copper'].includes(u.job)||u.order==='build'||u.weaponWork||u.productionProjectId||u.farmToolWork||u.haulageWork)work+=dt;}}
  const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0);
  return{share:work/all,dug,made:weapons()-had,built:own.length-stood,walls:own.filter(b=>['gate','palisade','stonewall','watchtower','barracks'].includes(b.type)).length,quarry:own.some(b=>b.type==='quarry'),kinds:own.map(b=>b.type).join()};
 }finally{Math.random=old;}
}
for(const difficulty of ['survival','apocalypse'])for(const kind of ['provisions','grain'])test(`${difficulty}, 3,000 ${kind}: the player's village on Auto works, digs, builds and arms`,{timeout:800000},()=>{
 const r=live(difficulty,kind,0,340),say=JSON.stringify(r);console.log(say);
 assert.ok(r.share>.5,'most free hands work: '+say);assert.ok(r.dug>=20,'stone is brought in: '+say);assert.ok(r.built>=4,'it builds: '+say);assert.ok(r.made>=2,'it makes weapons: '+say);assert.ok(r.walls>=2,'it raises walls: '+say);
});
test('survival, 3,000 provisions: another people does the same',{timeout:800000},()=>{
 const r=live('survival','provisions',1,340),say=JSON.stringify(r);console.log(say);
 assert.ok(r.share>.4,say);assert.ok(r.dug>=10,say);assert.ok(r.built>=4,say);assert.ok(r.made>=1,say);
});
