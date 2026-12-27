import test from 'node:test';
import assert from 'node:assert/strict';
import {Glide,GLIDE_RULES} from '../src/scene/glide.ts';
const man=(x=0)=>({x,y:0,z:0,facing:0,stride:0});
test('between two steps a walker is drawn on the way, and the world keeps its own places',()=>{
 const g=new Glide(),u=man(),s={units:[u],wildlife:[]},seen=[];let at=0;
 for(let step=0;step<8;step++){at=step*100;u.x=step;u.stride=step;g.note(s,at);for(let k=0;k<6;k++)g.show(s,at+k*16.7,()=>seen.push(u.x));assert.equal(u.x,step);assert.equal(u.stride,step);}
 const steady=seen.slice(18),moves=steady.slice(1).map((x,i)=>x-steady[i]);assert.ok(moves.every(m=>m>=-1e-9&&m<.3),JSON.stringify(moves));assert.ok(steady.at(-1)>6&&steady.at(-1)<=7);
});
test('a half-done step is not shown',()=>{const g=new Glide(),a=man(),b=man(5),s={units:[a,b]};g.note(s,0);a.x=1;b.x=6;g.note(s,100);a.x=2;let seen;g.show(s,200,()=>seen=[a.x,b.x]);assert.deepEqual(seen,[1,6]);assert.equal(a.x,2);});
test('jumps are jumps, the short way round is taken, newcomers stand where they are, and an error hands everything back',()=>{
 const g=new Glide(),u=man(),s={units:[u]};u.facing=3;g.note(s,0);u.x=GLIDE_RULES.jumpMetres+1;g.note(s,100);g.show(s,101,()=>assert.equal(u.x,GLIDE_RULES.jumpMetres+1));
 u.facing=-3;g.note(s,200);g.show(s,250,()=>assert.ok(Math.abs(u.facing)>3,String(u.facing)));
 const n=man(3);s.units.push(n);g.note(s,300);g.show(s,301,()=>assert.equal(n.x,3));
 u.x+=1;g.note(s,400);assert.throws(()=>g.show(s,420,()=>{throw Error('x');}));assert.equal(u.x,GLIDE_RULES.jumpMetres+2);
 const other={units:[man(9)]};g.show(other,430,()=>assert.equal(other.units[0].x,9));
});
test('boats and the herd glide like the people do, so nobody hops about on his own deck',()=>{
 const g=new Glide(),u=man(),b=man(),h=man(),s={units:[u],wildlife:[],boats:[b],livestock:[h]};g.note(s,0);for(const o of [u,b,h])o.x=2;g.note(s,100);let seen;g.show(s,150,()=>seen=[u.x,b.x,h.x]);assert.equal(seen[0],seen[1]);assert.equal(seen[0],seen[2]);assert.ok(seen[0]>0&&seen[0]<2);assert.equal(b.x,2);
});
