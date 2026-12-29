// A bridge brought down takes those on it into the river; they swim ashore. One bank never becomes a crossing again until it is rebuilt.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,plainField,fairArmies,setEnemy} from '../src/game/battleField.ts';
const battleGame=()=>{const set={...plainField(),place:'bridge',armies:fairArmies('bridge'),enemy:'still'},g=buildField(set);g.fieldPlace='bridge';setEnemy(g,set,'still');for(let i=0;i<10;i++)g.step(.05);return g;};
import {bridgeFalls} from '../src/game/bridgeFall.ts';
test('who stands on a bridge falls in with it and swims; who stands beside it does not',()=>{const g=battleGame(),b=g.state.buildings.find(b=>b.bridge),s=b.bridge,on=g.state.units.filter(u=>u.team===0).slice(0,6),off=g.state.units.filter(u=>u.team===0)[8];
 on.forEach((u,i)=>{const t=.3+i*.08;Object.assign(u,{x:s.ax+(s.bx-s.ax)*t,z:s.az+(s.bz-s.az)*t,y:b.y,order:'hold'});});const hp=on.map(u=>u.hp),was=off.hp;
 b.hp=0;g.state.walkDirty=true;for(let i=0;i<4;i++)g.step(.05);assert.equal(bridgeFalls(g).length,1);assert.ok(on.every((u,i)=>u.hp<hp[i]));assert.equal(off.hp,was);assert.ok(on.some(u=>u.hullRecovery));
 for(let i=0;i<60;i++)g.step(.05);for(const u of on)if(u.hullRecovery)assert.ok(u.y<b.y-1,'down in the water');
 for(let i=0;i<1400&&on.some(u=>u.hp>0&&u.hullRecovery);i++)g.step(.05);assert.ok(on.every(u=>u.hp<=0||!u.hullRecovery),'everyone who lives is ashore');assert.deepEqual(g.simulationErrors,[]);assert.equal(bridgeFalls(g).length,1);});
