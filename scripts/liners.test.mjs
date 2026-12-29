// Airports: a runway that finds its own level ground, a plane paid for once, people who fly because it is sooner, cargo that changes hands for real, and all of it after a save.
import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {LINERS,airwaysOf,planesOf,stripOf,linksOf,planeAt,siteStrip,airportIssue,onRunway,flyThese,airBargains,sendGoods,planeBeside,climbIn,climbOut,flightOf,worthAnAirport,planesWanted} from '../src/game/liners.ts';
import {STRIP,onStrip,tripOf,lieAt,bends,stripY} from '../src/game/airways.ts';import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';import {eraNotes} from '../src/game/eras/hooks.ts';
import {tradeStock} from '../src/game/tradeNeeds.ts';import {FUTURE_NEEDS,futureHome} from '../src/game/eras/work.ts';import {eachNear} from '../src/game/strike.ts';
const go=(g,s,each)=>{for(let i=0;i<s*5;i++){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);if(each?.())return true;}return false;};
const kit={engineSet:4,steel:16,cloth:8,motorFuel:40};
/** Two airports of one people, or one here and one of a friend. */
function pair(friend=false,age=8){
 const f=town(0,age),{g,t}=f;if(friend){f.other(1,420,0,10,age);f.meet(0,1);}
 const a=f.at('airport',0,-40),b=f.at('airport',420,-60,friend?1:0);Object.assign(t.items,kit);if(friend)Object.assign(g.tribe(1).items,{});go(g,10);return{...f,a,b};
}
const walker=(g,x,z,tx,tz,team=0)=>{const u=g.spawnUnit('worker',x,z,team);u.order='move';u.tx=tx;u.tz=tz;return u;};
test('a trip starts in one stand and ends in the other, without a jump, never under the ground',()=>{
 const s=(x,z,yaw,side)=>({id:1,x,z,yaw,side,y:4,ka:0,kn:0});for(const [A,B] of [[s(-200,0,1.57,1),s(200,60,1.57,-1)],[s(0,0,0,1),s(0,180,3.14,1)],[s(-100,-90,1.2,-1),s(120,30,-1.9,1)]])for(const age of [7,8,10])for(const [i,j] of [[0,1],[1,0],[2,1],[1,2]]){
  const hill=(x,z)=>Math.hypot(x,z)<30?30:4,t=tripOf(A,i,B,j,age,hill,400),e=lieAt(t,1e9),q=onStrip(B,STRIP.slots[j],STRIP.stand);assert.ok(Math.hypot(e.x-q.x,e.z-q.z)<.6,'in its stand');assert.ok(Math.abs(Math.sin(e.yaw-B.yaw))<.02);
  for(let k=1;k<t.x.length;k++){assert.ok(Math.hypot(t.x[k]-t.x[k-1],t.z[k]-t.z[k-1])<2.1);assert.ok(t.t[k]>t.t[k-1]);assert.ok(t.y[k]>=3.9);}
  for(let c=0;c<t.total;c+=.5){const p=lieAt(t,c);if(Math.hypot(p.x,p.z)<28&&c>t.lift+4&&c<t.down-4)assert.ok(p.y>30,'over the hill');}assert.ok(t.lift<t.down&&t.total<130);}
 assert.ok(bends([0,0,0],[0,50,0],5).reduce((n,b)=>n+b.len,0)<50.1,'straight on is straight on');
});
test('the runway finds level ground, clears it, is walked on, and nothing is built on it; steep or wet ground is refused',()=>{
 const f=town(0,8),{g}=f;g.state.trees.push({id:9001,kind:'tree',x:4,z:-14,y:4,amount:20,maxAmt:20,regenT:0});const wood=g.tribe(0).wood,b=f.at('airport',0,-40);go(g,4);
 const s=stripOf(g,b.id);assert.ok(s);assert.ok(Math.hypot(s.x-b.x,s.z-b.z)>20);assert.ok(g.tribe(0).wood>wood);const m=onStrip(s,10,0);assert.ok(onRunway(g,m.x,m.z,5,5));assert.match(g.placementIssue('hut',Math.round(m.x),Math.round(m.z),0),/runway/);assert.ok(g.travelHeight(m.x,m.z)>=g.height(m.x,m.z));assert.ok(g.walkable(m.x,m.z));
 const h=g.height;g.height=(x,z)=>4+z*.4;assert.equal(siteStrip(g,0,120),null);assert.match(airportIssue(g,0,121,0),/fairly level/);g.height=h;
 b.hp=0;go(g,4);assert.ok(airwaysOf(g).strips[0].gone,'the old runway lies there still');assert.equal(stripOf(g,b.id),undefined);assert.equal(onRunway(g,m.x,m.z,5,5),false,'and may be built on');const again=f.at('airport',0,-40);go(g,4);assert.equal(stripOf(g,again.id).x,s.x,'or used again');assert.equal(g.state.levels.length,1,'without digging twice');
});
test('rough ground is cut and filled to a level the wheels can use, gently round the edge, once and for good',()=>{
 const f=town(0,8),{g}=f,W=g.world,n=W.segs+1;for(let i=0;i<W.heights.length;i++){const x=(i%n)/W.segs*W.size-W.size/2,z=Math.floor(i/n)/W.segs*W.size-W.size/2;if(z<-2)W.heights[i]=6+1.6*Math.sin(x/11)+.8*Math.cos(z/9);}
 g.rebuildWalk();const b=f.at('airport',0,-60),raw=[];for(let a=-36;a<=36;a+=4)raw.push(g.height(a,-34));assert.ok(Math.max(...raw)-Math.min(...raw)>1.5,'hills');go(g,4);const s=stripOf(g,b.id);assert.ok(s);
 for(let a=-33;a<=33;a+=3)for(let q=-5;q<=30;q+=5){const p=onStrip(s,a,q);assert.ok(Math.abs(g.height(p.x,p.z)-stripY(s,a,q))<.12,'level at '+a+' '+q+': '+(g.height(p.x,p.z)-stripY(s,a,q)));}
 for(let q=-30;q<40;q+=1){const p=onStrip(s,10,q),o=onStrip(s,10,q+1);assert.ok(Math.abs(g.height(p.x,p.z)-g.height(o.x,o.z))<.75);}assert.ok(Math.abs(b.y-g.height(b.x,b.z))<.01);
 const h=decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))),m=onStrip(s,-20,3);assert.equal(h.height(m.x,m.z),g.height(m.x,m.z),'the same after a save');
});
test('one airport alone does nothing and says why; two get one plane, paid for once',()=>{
 const f=town(0,8),{g,t}=f,a=f.at('airport',0,-40);Object.assign(t.items,kit);go(g,20);assert.equal(planesOf(g).length,0);assert.match(eraNotes(g,a),/second airport/);assert.equal(t.items.engineSet,4);
 const b=f.at('airport',420,-60);t.items.engineSet=0;go(g,20);assert.equal(linksOf(g,a)[0].id,b.id);assert.equal(planesOf(g).length,0);assert.equal(planesWanted(g,0),2);assert.match(eraNotes(g,a),/engine sets/);
 t.items.engineSet=2;go(g,20);assert.equal(planesOf(g).length,1);assert.equal(t.items.engineSet,0);assert.equal(t.items.steel,16-LINERS.cost.steel);go(g,60);assert.equal(planesOf(g)[0].runs,0,'it does not fly empty');
});
test('whoever goes that way flies with his load, high above the ground, and walks on from there; a short walk is walked',()=>{
 const {g,t}=pair(),u=walker(g,-10,-4,430,20),near=walker(g,6,-6,-40,40);u.carry=9;u.carryType='stone';const fuel=t.items.motorFuel;let flew=false,high=0,out=false,wrong=false;
 go(g,260,()=>{if(u.ride){flew=true;high=Math.max(high,u.y);if(u.ride.air){let seen=false;eachNear(g,u.x,u.z,3,o=>{if(o===u)seen=true;});assert.equal(seen,false,'nobody below reaches him');}}else if(flew)out=true;if(near.ride)wrong=true;return out&&u.x>390;});
 assert.ok(flew,'he took the plane');assert.ok(high>20,'high: '+high);assert.ok(u.x>390);assert.equal(u.ride,undefined);assert.equal(wrong,false);assert.ok(t.items.motorFuel<fuel);assert.equal(u.carry,9);
 assert.ok(go(g,200,()=>planesOf(g).every(p=>!p.fly&&p.at===p.home)),'it comes home');
});
test('without fuel it stays; the last age flies on current',()=>{
 const f=pair(false,10),{g,t}=f;t.items.motorFuel=0;walker(g,-10,-4,430,20);go(g,60);assert.equal(planesOf(g)[0].held,'fuel');f.power();walker(g,-10,-4,430,20);assert.ok(go(g,60,()=>!!planesOf(g)[0].fly));
});
test('a flight goes on after a save, with everybody in it, and arrives at the same moment',()=>{
 const {g}=pair(),u=walker(g,-10,-4,430,20);assert.ok(go(g,120,()=>u.ride?.air));const h=decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))),w=h.state.units.find(o=>o.id===u.id);assert.deepEqual(w.ride,u.ride);const p=planesOf(g).find(p=>p.id===u.ride.train),q=planesOf(h).find(q=>q.id===p.id);{const m=planeAt(h,q,h.state.time+7),n=planeAt(g,p,g.state.time+7);assert.ok(Math.hypot(m.x-n.x,m.y-n.y,m.z-n.z)<.3);}
 h.vision.fill(2);h.state.paused=false;assert.ok(go(h,120,()=>!w.ride));assert.ok(w.x>380);
 const bad=JSON.parse(JSON.stringify(encodeGame(g)));bad.state.airways.planes.find(q=>q.id===u.ride.train).fly.since=null;const k=decodeGame(bad);assert.ok(!planesOf(k).some(q=>q.id===p.id));assert.equal(k.state.units.find(o=>o.id===u.id).ride,undefined);
});
test('cargo changes hands for real: out of our stores, into theirs, and theirs into ours; if there is a war it comes home',()=>{
 const f=pair(true),{g,t,a}=f,o=g.tribe(1);Object.assign(t.items,{engineSet:4,steel:40,cloth:80,motorFuel:60});Object.assign(o.items,{coal:120,copperWire:60});o.iron=300;t.iron=0;go(g,20);assert.equal(planesOf(g).length,2,'one for people, one for goods');
 const d=airBargains(g,a)[0];assert.ok(d,'there is a trade that pays');const give=tradeStock(g,0,d.give.kind),get=tradeStock(g,0,d.get.kind),theirs=tradeStock(g,1,d.give.kind),p=planesOf(g).find(p=>p.goods);
 const c=choicesFor(g,a).find(c=>/:send-/.test(c.id));assert.ok(c);assert.equal(c.blocked,null);const r=answerEraChoice(g,c.id);assert.ok(r.ok,r.reason);assert.ok(p.hold[0].amount===d.give.amount);assert.ok(Math.abs(tradeStock(g,0,d.give.kind)-(give-d.give.amount))<2);
 assert.ok(go(g,150,()=>p.at===f.b.id&&!p.fly));assert.ok(tradeStock(g,1,d.give.kind)>theirs+d.give.amount*.8);assert.equal(p.hold[0].kind,d.get.kind);assert.ok(go(g,200,()=>p.at===a.id&&!p.fly));assert.equal(p.hold,undefined);assert.ok(tradeStock(g,0,d.get.kind)>get+d.get.amount*.8);
 assert.ok(!choicesFor(g,a).find(c=>/auto-off/.test(c.id)),'it asks first');go(g,60);assert.ok(!p.fly,'the player says what goes');assert.ok(answerEraChoice(g,choicesFor(g,a).find(c=>/auto-on/.test(c.id)).id).ok);assert.ok(go(g,120,()=>!!p.fly),'now by itself');
});
test('another people does the same: it wants an airport, finds a place for it, buys a plane and flies its traders',()=>{
 const f=town(1,8),{g,t}=f;f.other(2,420,0,10,8);f.meet(1,2);assert.ok(worthAnAirport(g,1));const camp=g.campOf(1),at=futureHome(g,1,'airport',camp);assert.ok(at);assert.equal(g.placementIssue('airport',at.x,at.z,1),null);
 const a=f.at('airport',at.x,at.z),b=f.at('airport',430,-60,2);Object.assign(t.items,kit);go(g,20);const p=planesOf(g).find(p=>p.team===1);assert.ok(p);assert.equal(p.home,a.id);const q=g.travelHeight(at.x,at.z);void q;const s=stripOf(g,a.id),c=onStrip(s,0,STRIP.front+4),u=walker(g,c.x+3,c.z+6,430,10,1);assert.ok(go(g,150,()=>!!u.ride),'he flies');assert.ok(go(g,150,()=>!u.ride&&u.x>380));void b;
});
test('the player sends fighters by air, and may get in himself',()=>{
 const {g,a,b}=pair(),men=[0,1,2,3].map(i=>g.spawnUnit('spearman',i*2,-46,0));for(const m of men)m.order='hold';const c=choicesFor(g,a).find(c=>/fly-/.test(c.id));assert.ok(c);const r=answerEraChoice(g,c.id);assert.ok(r.ok,r.reason);
 assert.ok(go(g,240,()=>men.every(m=>m.x>380&&!m.ride)),'all four are over there: '+men.map(m=>[m.x|0,m.z|0,m.order,!!m.ride,m.workReason]).join(' | '));assert.ok(flyThese(g,[1],b.id,a.id).ok===false);
 assert.ok(go(g,200,()=>planesOf(g)[0].at===a.id&&!planesOf(g)[0].fly));const p=planesOf(g)[0],l=planeAt(g,p),u=g.spawnUnit('spearman',0,0,0);let near=null;for(let dx=-6;dx<=6&&!near;dx+=.5)for(let dz=-6;dz<=6&&!near;dz+=.5){u.x=l.x+dx;u.z=l.z+dz;near=planeBeside(g,u);}assert.equal(near,p);assert.ok(climbIn(g,u,p));assert.equal(flightOf(g,u),p);assert.ok(climbOut(g,u));assert.equal(u.ride,undefined);
 assert.ok(climbIn(g,u,p));assert.ok(go(g,60,()=>u.ride?.air));assert.equal(climbOut(g,u),false,'not in the air');
});
