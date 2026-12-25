import test from 'node:test';
import assert from 'node:assert/strict';
import {RouteFieldMap,ROUTE_FIELD_RULES} from '../src/scene/routeField.ts';
import {paintRouteField,traceStep,tickRouteWear} from '../src/game/routeWear.ts';
import {Game} from '../src/game/sim.ts';
/** The map as a graphics chip would hold it: only what is sent arrives. */
const chip=map=>{const held=new Uint8Array(map.texture.image.data.length);let version=-1,sent=0;return{held,take(){const t=map.texture;if(t.version===version)return 0;version=t.version;const d=t.image.data;sent=0;if(!t.updateRanges.length){held.set(d);sent=d.length;}else{for(const r of t.updateRanges){held.set(d.subarray(r.start,r.start+r.count),r.start);sent+=r.count;}t.clearUpdateRanges();}t.onUpdate?.(t);return sent;}};};
function journey(g,a,b,id){const u={id,team:0,hp:10,order:'gather',x:a.x,z:a.z,type:'worker'},n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.8);for(let i=1;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;g.state.time+=.4;traceStep(g,u,x,z,b.x,b.z);u.x=x;u.z=z;}}
test('only the changed stretches of the paths are sent, and the chip holds the same picture as a full painting',()=>{
 const g=new Game();g.reset(4,18,{size:1040,layout:'pangaea'});g.enterIsland();g.state.trails=[];const size=g.world.size,map=new RouteFieldMap(size),c=chip(map);let now=0,whole=0,part=0,seen=0;const spots=[[-70,-20,40,35],[10,60,60,-40],[-90,80,-20,10]].map(([x,z,p,q])=>[{x,z},{x:p,z:q}]);
 map.update(g,now,'clear',0);whole=c.take();assert.equal(whole,map.res*map.res*4);
 for(let k=0;k<30;k++){const [a,b]=spots[Math.floor(k/7)%3];journey(g,a,b,k%3+1);journey(g,b,a,k%3+1);if(k>24)for(let t=0;t<600;t+=3){g.state.time+=3;tickRouteWear(g,3);}now+=ROUTE_FIELD_RULES.minIntervalMs+1;if(k===20)map.sendWhole();if(k!==9)map.update(g,now,'clear',0);const n=c.take();if(n&&k!==20){part=Math.max(part,n);seen++;}assert.deepEqual(c.held,map.texture.image.data,'after painting '+k);}
 const again=new RouteFieldMap(size);again.update(g,0,'clear',0);assert.deepEqual(again.texture.image.data,map.texture.image.data,'the same as painted from nothing');
 console.log('pass '+JSON.stringify({whole,part,seen}));assert.ok(seen>0,'the world has paths');assert.ok(part<whole*.2);
});
test('a field painted over an old one equals a new one',()=>{
 const f=paintRouteField([],1,200,1);f.wear[5*200+3]=1;f.hash[5*200+3]=.9;f.rows[5]=1;const again=paintRouteField([],1,200,1,f);assert.equal(again,f);assert.ok(f.wear.every(v=>v===0)&&f.hash.every(v=>v===.5)&&f.rows.every(v=>v===0));
});
