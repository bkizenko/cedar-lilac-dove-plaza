// Shared by the size profile and its tests: a core New game of a given size with a given number of people at home, Auto on, everything seeded.
import {Game} from '../src/game/sim.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {FIRST_BOOT_GENERATION} from '../src/game/engine.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
export function seedRandom(n=12345){let s=n>>>0;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function speedWorld(size,people=90,seed=42){
 seedRandom();
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions('new'),size,seed}));
 const g=new Game();g.reset(seed,FIRST_BOOT_GENERATION,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};
 const home=g.world.camps.find(c=>c.team===0),mine=g.state.units.filter(u=>u.team===0).length;
 for(let i=mine;i<people;i++){const a=i*2.399963,r=6+Math.sqrt(i)*2.2;const u=g.spawnUnit('worker',home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,0);u.y=g.height(u.x,u.z);}
 const t=g.tribe(0);t.food=people*40;t.foodLots={provisions:people*40};t.wood=400;t.stone=300;if(t.survival)t.survival.waterLiters=people*7;
 g.state.paused=false;g.state.speed=16;g.setAutoWork(true);
 return g;
}
/** One tick of the live game at 16x and 30 steps a second. */
export function run(g,steps){for(let i=0;i<steps;i++){if(g.state.encounter)answerEncounter(g,'greet');g.step(1/30);}}
export const counts=g=>({people:g.state.units.filter(u=>u.team===0&&u.hp>0).length,others:g.state.units.filter(u=>u.team!==0&&u.hp>0).length,peoples:g.state.tribes.length,trees:g.state.trees.length,stones:g.state.stones.length,forage:g.state.forage.length,wildlife:g.state.wildlife.length,fish:g.state.fish.length,buildings:g.state.buildings.length});
