// Quick look at who the bands choose and which way they come. node scripts/raider-bands-probe.mjs [seed] [preset] [size]
import {Game} from '../src/game/sim.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {tickBands,bandsWanted,homeBeyond} from '../src/game/bands/life.ts';import {bandsOf} from '../src/game/bands/state.ts';import {bandTargets,townsOf} from '../src/game/bands/targets.ts';import {passageTo} from '../src/game/bands/passage.ts';
const [seed=4242,preset='continents',size=1560]=process.argv.slice(2);
const g=new Game();g.reset(+seed,23,{preset,size:+size,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();const s=g.state;s.conflict='balanced';s.time=1000;s.raidT=60;
let hall=s.buildings.find(b=>b.team===0&&b.type==='townhall');const c=hall??g.campOf(0);
for(const t of s.tribes){if(!t.alive||t.id===3)continue;const h=g.campOf(t.id);let b=s.buildings.find(b=>b.team===t.id&&b.type==='townhall');if(!b){b=g.makeBld('townhall',h.x,h.z,t.id);b.build=1;b.hp=b.maxHp;s.buildings.push(b);}for(let i=0;i<14;i++)g.spawnUnit('worker',h.x+5+i%5,h.z+5+Math.floor(i/5),t.id);t.food+=500;}
// a second town of the player's
let p=null;for(let i=0;i<900&&!p;i++){const a=i*2.4,d=110+i*.3,x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d;if(g.walkable(x,z)&&g.workBoard.connected(g,c.x+6,c.z+6,x,z))p={x,z};}
if(p){const b=g.makeBld('townhall',p.x,p.z,0);b.build=1;b.hp=b.maxHp;s.buildings.push(b);for(let i=0;i<8;i++){const u=g.spawnUnit('worker',p.x+6+i%4,p.z+6,0);u.homeHall=b.id;}}
s.walkDirty=true;g.rebuildWalk();
for(const t of townsOf(g))console.log('town',t.hall.id,'team',t.team,'at',t.hall.x|0,t.hall.z|0,'adults',t.adults,'power',t.power.toFixed(1),'food',t.food|0);
tickBands(g);s.time+=3;tickBands(g);console.log('wanted',bandsWanted(g));
for(const b of bandsOf(g)){const from=homeBeyond(g,b);console.log(b.name,b.camp===undefined?'beyond':'camp '+b.camp,b.people,'food',b.food|0,JSON.stringify(b.chief));if(b.camp!==undefined)continue;
 for(const x of bandTargets(g,b,from,b.people).slice(0,3)){const t0=performance.now(),w=passageTo(g,x.town.hall,b.bearing,x.count);console.log('   ',x.town.team,x.town.hall.id,x.aim,x.count,'score',x.score.toFixed(1),x.why,w?`${w.sea?'sea':'land'} ${w.metres|0} m, turns ${w.route.length}, edge ${w.origin.x|0},${w.origin.z|0} ashore ${Math.hypot(w.landing.x-x.town.hall.x,w.landing.z-x.town.hall.z)|0} m off`:'no way',(performance.now()-t0|0)+'ms');}}
