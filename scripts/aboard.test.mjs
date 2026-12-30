// Life on board: feet keep to clear planks, one can go below on every ship that has room there, sleep, eat, take arms, serve the guns and fight boarders; the crew stand to their posts.
import test from 'node:test';import assert from 'node:assert/strict';
const R='../src/game/';const {buildField,plainField,rosterOf,beginFight}=await import(R+'battleField.ts'),{ageOfArmies,armyOf}=await import(R+'battleTimes.ts'),D=await import(R+'walkDeck.ts'),S=await import(R+'ships/stations.ts'),A=await import(R+'ships/aboard.ts'),{roomEntry,roomFree,roomSeen,roomStep}=await import(R+'roomPlan.ts'),{SEA_SHIPS}=await import(R+'sea/sandbox.ts'),{ensureNaval}=await import(R+'navalPorts.ts');
const sea=(kind,n=1,enemy='still')=>{const s=plainField();s.place='sea';s.enemy=enemy;s.armies=[armyOf({[kind]:n},2),armyOf({[kind]:n},2)];s.age=ageOfArmies(s.armies);const g=buildField(s),r=rosterOf(g);beginFight(g,s);return{g,r};};
const DEEP=SEA_SHIPS.filter(k=>k!=='longCanoe');
test('below-deck gun work is quiet until a real broadside',async()=>{
 const {WalkMode}=await import(R+'walkMode.ts');
 const {armsOf,giveFire,takenInHand,tickSeaWar}=await import(R+'sea/war.ts');
 const {g,r}=sea('gunShip'),b=g.state.boats.find(q=>q.team===0),foe=g.state.boats.find(q=>q.team!==0);
 const u=r.mine.find(q=>q.boat?.id===b.id&&q.id!==b.captain),plan=D.holdPlan(g,b);
 const stock=g.tribe(0).items,ammo=armsOf(b).ammo,real=[],feedback=[];
 Object.assign(foe,{x:b.x+40,z:b.z});b.facing=0;
 g.visibleAt=()=>true;takenInHand.add(b);takenInHand.add(foe);
 g.onSfx=(name,at)=>{if(at?.x===b.x&&at?.z===b.z)real.push(name);};stock[ammo]=3;
 g.state.time=10;assert.ok(giveFire(g,b));tickSeaWar(g);
 assert.equal(stock[ammo],2,'an initial real shot starts the reload');
 assert.deepEqual(real,['cannon']);real.length=0;
 const walk=new WalkMode({audio:{play:cue=>feedback.push(cue)},presentationNotice:notice=>feedback.push(notice)},
  {world:()=>g,whole:()=>g,crossed:()=>{}});
 const gun=plan.things.find(q=>q.k==='gun');
 const x=gun.x+1,z=gun.z,yaw=Math.PI/2;
 const work=()=>{
  const deed=A.deedBelow(g,u,b,plan,x,z,yaw);assert.equal(deed?.act,'fire');
  const room={plan,x,z,use:deed,doing:{deed,at:deed.takes-.05},foes:[]};
  walk.belowDeck(u,{yaw},room,{forward:0,strafe:0},.1);assert.equal(room.doing,null);
 };
 g.state.time=10.6;work();tickSeaWar(g);
 assert.deepEqual(feedback,['Loading']);assert.deepEqual(real,[]);assert.equal(stock[ammo],2);
 feedback.length=0;g.state.time=30;foe.hp=0;work();tickSeaWar(g);
 assert.deepEqual(feedback,[]);assert.deepEqual(real,[]);assert.equal(stock[ammo],2);
 foe.hp=1000;foe.x=b.x+40;foe.z=b.z;b.facing=0;g.state.time=32;work();tickSeaWar(g);
 assert.deepEqual(feedback,[]);assert.deepEqual(real,['cannon']);assert.equal(stock[ammo],1);
 assert.ok(foe.hp<1000);
 real.length=0;stock[ammo]=0;g.state.time=45;work();tickSeaWar(g);
 assert.deepEqual(feedback,[]);assert.deepEqual(real,[]);assert.equal(stock[ammo],0);
});
test('the Cog companion keeps feet outside the stair treads',()=>{
 const {g}=sea('cog'),b=g.state.boats.find(boat=>boat.team===0),p=D.holdPlan(g,b);
 const stern=p.d/2;
 assert.equal(roomFree(p,0,stern-.753),false,'the rendered rear tread must be solid');
 assert.ok(roomFree(p,-1,stern-.753),'the port side of the stairs remains walkable');
 const start=stern-1.5;
 let pos={x:0,z:start};
 for(let i=0;i<20;i++)pos=roomStep(p,pos.x,pos.z,0,.15);
 assert.ok(pos.z>start&&pos.z<=stern-1.31,'walk stops at the foot of the ladder');
 assert.equal(roomSeen(p,pos.x,pos.z,Math.PI,()=> 'Crew')?.word,'Go up');
 assert.ok(roomStep(p,pos.x,pos.z,0,-.2).z<pos.z,'turning back into the hold stays possible');
});
test('the Longship and War galley block their masts without cutting off the helm or bow',()=>{
 for(const [kind,masts] of [['longship',[.32]],['warGalley',[.6975,3.565]]]){
  const {g,r}=sea(kind),b=g.state.boats.find(boat=>boat.team===0);
  const u=r.mine.find(person=>person.boat?.id===b.id&&person.id!==b.captain),d=D.stepOn(g,u);
  for(const other of g.state.boats)if(other!==b)other.hp=0;
  const walk=(mast,relativeYaw,frames)=>{
   let closest=Infinity;
   for(let i=0;i<frames;i++){
    D.deckStep(g,u,b,d,b.facing+relativeYaw,1,0,false,.05);
    closest=Math.min(closest,Math.hypot(d.along-mast,d.side));
   }
   return closest;
  };
  for(const mast of masts)for(const side of [-1,1]){
   Object.assign(d,{along:mast-.6,side:0});
   assert.ok(walk(mast,Math.PI,12)>.5,kind+' walked through a mast at '+mast);
   walk(mast,-side*Math.PI/2,8);
   assert.ok(d.side*side>.56,kind+' cannot step around the mast');
   assert.ok(walk(mast,Math.PI,13)>.5,kind+' mast detour crossed the obstacle');
   assert.ok(d.along>mast+.55,kind+' cannot reach the far side of the mast');
   walk(mast,0,80);
   assert.equal(D.deckSeen(g,u,b,d)?.what,'helm',kind+' helm is no longer reachable from the bow');
  }
 }
});
test('one goes below on every ship, wherever one stands on her deck but at the helm; walking never leaves the clear planks',()=>{for(const k of DEEP){const {g,r}=sea(k),b=g.state.boats.find(b=>b.team===0);for(const o of g.state.boats)if(o!==b)o.hp=0;const u=r.mine.find(u=>u.boat.id===b.id&&u.id!==b.captain),d=D.stepOn(g,u);let seen=0,n=0,went=0;const kinds=new Set();
 for(let i=0;i<1500;i++){const a=i*.013+Math.floor(i/90)*2.3,x=d.along,y=d.side;D.deckStep(g,u,b,d,a,1,0,true,.05);went+=Math.hypot(d.along-x,d.side-y);const h=S.planks(b,d.along,d.side);assert.notEqual(h,null,k+' stands in something at '+d.along.toFixed(2)+' '+d.side.toFixed(2));const w=D.deckSeen(g,u,b,d);n++;kinds.add(w?.what);if(w?.what==='below')seen++;}assert(went>18,k+' is a cage: '+went);assert(seen>n*.3,k+' '+seen+' of '+n+' '+[...kinds]);}});
test('every ship has a berth, food and arms below, each within reach of the feet',()=>{for(const k of DEEP){const {g,r}=sea(k),b=g.state.boats.find(b=>b.team===0),p=D.holdPlan(g,b),u=r.mine.find(u=>u.boat.id===b.id);Object.assign(g.tribe(0),{food:50,blades:5,spears:5});const found=new Set();b.leak=.004;
 // flood the floor from the foot of the ladder
 const landing=roomEntry(p);assert.ok(roomFree(p,landing.x,landing.z),k+' ladder lands on clear floor');
 assert.equal(roomSeen(p,landing.x,landing.z,Math.PI,()=> 'Crew')?.word,'Go up',k+' ascends from the landing');
 const seen=new Set(),st=[[landing.x,landing.z]];while(st.length){const [x,z]=st.pop(),id=Math.round(x*5)+','+Math.round(z*5);if(seen.has(id))continue;seen.add(id);for(let a=0;a<8;a++){const w=A.deedBelow(g,u,b,p,x,z,a*Math.PI/4);if(w)found.add(w.act);}for(const [dx,dz] of [[.2,0],[-.2,0],[0,.2],[0,-.2]]){const q=roomStep(p,x,z,dx,dz);if(Math.hypot(q.x-x,q.z-z)>.1)st.push([q.x,q.z]);}}
 for(const w of ['sleep','eat'])assert(found.has(w),k+': '+w+'; found '+[...found]+' among '+p.things.map(t=>t.k));assert(p.things.some(t=>['rack','lockers','shields'].includes(t.k)),k+' arms');}});
test('a meal takes food and stills hunger, a berth gives rest, the pump lowers the water',()=>{const {g,r}=sea('cog'),b=g.state.boats.find(b=>b.team===0),u=r.mine[0],t=g.tribe(0);t.food=10;u.hunger=50;u.hp=u.maxHp*.5;u.fatigue=.5;assert.equal(A.doneBelow(g,u,b,'eat'),null);assert.equal(t.food,9);assert.equal(u.hunger,0);const hp=u.hp;for(let i=0;i<100;i++)A.restBelow(u,.1);assert(u.fatigue<.2);assert(u.hp>hp);b.leak=.01;A.doneBelow(g,u,b,'pump');assert(b.leak<.007);t.food=0;assert.equal(A.doneBelow(g,u,b,'eat'),'No food left');});
test('boarders come down the ladder, strike, and fall to one\'s own blows',()=>{const {g,r}=sea('gunShip'),b=g.state.boats.find(b=>b.team===0),o=g.state.boats.find(b=>b.team!==0),u=r.mine.find(u=>u.boat.id===b.id),p=D.holdPlan(g,b);p.people=[];ensureNaval(g).boardings.push({id:g.id(),attackerBoat:o.id,targetBoat:b.id,startedAt:0,seconds:0});assert(A.boarders(g,b).length>0);const foes=[],hp=u.hp;let came=0;for(let i=0;i<400;i++){g.state.time+=.05;if(A.fightBelow(g,u,b,p,foes,0,0,.05))came++;for(const f of foes)assert(roomFree(p,f.x,f.z),'a boarder steps clear of the stairs and furniture');}assert(came>0&&foes.length>0);assert(u.hp<hp,'they strike '+JSON.stringify(foes)+[u.hp,hp]);
 const f=foes.filter(f=>f.does!=='fallBack').sort((a,c)=>Math.hypot(a.x,a.z)-Math.hypot(c.x,c.z))[0],foe=r.theirs.find(q=>q.id===f.id);u.hp=u.maxHp;let k=0;while(foe.hp>0&&k++<30){g.state.time+=1;assert(A.strikeBelow(g,u,foes,0,0,Math.atan2(-f.x,-f.z),false,p));}assert(foe.hp<=0);A.fightBelow(g,u,b,p,foes,0,0,.05);assert.equal(f.does,'fallBack');});
test('with an enemy near the crew man the side that faces him; nobody stands in a mast, a gun or a wall',()=>{for(const k of DEEP.filter(k=>k!=='submarine'&&k!=='deepHunter')){const {g,r}=sea(k),b=g.state.boats.find(b=>b.team===0),o=g.state.boats.find(b=>b.team!==0);
 const lay=()=>{o.x=b.x+Math.cos(b.facing)*55;o.z=b.z-Math.sin(b.facing)*55;const c=g.state.units.find(u=>u.id===o.captain);c.x=o.x;c.z=o.z;};b.hp=o.hp=1e6;for(let i=0;i<20*14;i++){lay();for(const u of [...r.mine,...r.theirs])u.hp=u.maxHp;g.step(.05);}assert.equal(S.alarm(g,b),1,k+' '+[o.hp,o.captain,g.isFoe(b.team,o.team),Math.hypot(o.x-b.x,o.z-b.z)]);
 const men=r.mine.filter(u=>u.boat?.id===b.id&&u.id!==b.captain).map(u=>S.postOf(u)).filter(Boolean),deck=men.filter(w=>w.face!==Math.PI);assert(men.length>0,k);if(S.clearPlanks(b).length)for(const w of deck)assert.notEqual(S.planks(b,w.along,w.side),null,k);if(deck.length>=4)assert(deck.filter(w=>w.face===Math.PI/2).length>=deck.length*.4,k+' '+deck.map(w=>w.face.toFixed(1)));}});
