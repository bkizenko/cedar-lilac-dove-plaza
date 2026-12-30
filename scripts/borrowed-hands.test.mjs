// Everybody has work; the player lays out a building; two come, build it, and go back to what they did.
import test from 'node:test';import assert from 'node:assert/strict';import {Game} from '../src/game/sim.ts';import {oneIsEnough} from '../src/game/borrowedHands.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
test('a laid-out hearth is built though all five were sent to gather, and they gather again afterwards',()=>{
 const g=new Game();g.reset(77,21,{difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();const mine=()=>g.state.units.filter(u=>u.team===0&&u.hp>0),jobs=new Map();
 for(const[i,u]of mine().entries()){u.job=i<3?'food':'wood';u.jobLock=true;u.order='idle';jobs.set(u.id,u.job);}
 const c=g.campOf(0),p=g.findOpenSpot(c.x,c.z,'hearth',0);assert.ok(p&&g.placeBuilding('hearth',p.x,p.z,0));const b=g.state.buildings.at(-1);
 assert.equal(mine().filter(u=>u.buildOrder===b.id||u.constructionQueue?.sites.includes(b.id)).length,2);
 for(let i=0;i<1800&&b.build<1;i++){g.state.encounter=undefined;g.step(.1);}assert.ok(b.build>=1,'built');for(let i=0;i<100;i++){g.state.encounter=undefined;g.step(.1);}
 for(const u of mine())if(jobs.has(u.id))assert.deepEqual([u.job,u.jobLock],[jobs.get(u.id),true]);
});
test('one fire is enough; fields, walls and later homes go on',()=>{const h={type:'hut',team:0,hp:1};assert.equal(oneIsEnough([],'hearth'),true);assert.equal(oneIsEnough([h],'hut'),true);assert.equal(oneIsEnough([h,h],'hut'),false);assert.equal(oneIsEnough([],'farm'),false);});
