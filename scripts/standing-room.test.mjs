// Soldiers who stand still never stay inside each other; ranks at arm's length keep their places.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,plainField,fairArmies,setEnemy} from '../src/game/battleField.ts';
test('two who stand in one spot step apart, a rank stays as it stands',()=>{const set={...plainField(),armies:fairArmies('field'),enemy:'still'},g=buildField(set);setEnemy(g,set,'still');const m=g.state.units.filter(u=>u.team===0&&u.type!=='leader'&&u.gunId===undefined&&!u.haulage&&!u.riding).slice(0,6);
 g.state.units=[...m];m.forEach((u,i)=>{u.order='hold';u.drill=undefined;u.x=i<2?0:20+i*.95;u.z=i<2?i*.05:0;u.y=g.height(u.x,u.z);});const was=m.slice(2).map(u=>u.x);for(let i=0;i<60;i++)g.separate(.05);
 assert.ok(Math.hypot(m[0].x-m[1].x,m[0].z-m[1].z)>.7);m.slice(2).forEach((u,i)=>assert.ok(Math.abs(u.x-was[i])<.02));});
