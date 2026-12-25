// Artillery: crews, loading, flight, bounces, bursts, own people in the way, capture, saves, and the battle field's armies.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,plainField,setEnemy,reinforce,kindsAt,kindIn,rosterOf,resultOf,raidCost,standEasy,fairArmies,usualEnemy,armySize,deployArmies} from '../src/game/battleField.ts';
import {GUNS,GUN_KINDS,gunsAt,placeGun,gunOrder,lay,masked,crewOf,gunCards} from '../src/game/guns/index.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';
const field=(over={})=>{const s={...plainField(),age:5,...over};return{g:buildField(s),s};};
const run=(g,sec,each)=>{for(let i=0;i<sec*20;i++){g.state.paused=false;g.step(.05);if(each?.()===false)break;}};
const army=(foot,guns=[],skill=2)=>({groups:[{type:'spearman',count:foot},...guns.map(q=>({type:q.kind,count:q.count}))],skill});
const clear=g=>{g.state.units=[];g.state.formations=[];g.state.guns=undefined;};
const men=(g,n,x,z,team,type='spearman',wide=10)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(type,x+(i%wide)*1,z-Math.floor(i/wide)*1.2,team);u.militia=true;u.order='hold';u.stationOnArrival=true;return u;});
test('every age from the Classical on has its pieces, each with a crew, shot and a way to reach its range',()=>{
 for(let a=0;a<2;a++)assert.equal(gunsAt(a).length,0);assert.deepEqual(gunsAt(2),['ram']);assert.ok(GUNS.ram.touch&&GUNS.ram.wall[0]>0);for(let a=3;a<=10;a++)assert.ok(gunsAt(a).length>=1,'age '+a);
 for(const k of GUN_KINDS.filter(k=>k!=='ram')){const d=GUNS[k];assert.ok(d.min>=1&&d.min<=d.crew&&Object.keys(d.shots).length,k);assert.ok(lay(k,d.range,0),k+' reaches');}
});
test('a cannon ball runs through a file and bounces on; the crew loads faster when it is whole; nothing fires without hands',()=>{
 const {g}=field();clear(g);const foes=men(g,32,-81,20,1,'spearman',8),crew=men(g,6,-77,95,0,'gunner'),q=placeGun(g,'cannon',0,{x:-77.5,z:90},Math.PI,crew);q.shots.canister=0;let bounced=0,most=0;
 const stand=l=>{for(const u of l){delete u.rout;delete u.withdraw;delete u.nerve;if(u.order!=='hold'){u.order='hold';u.target=null;}}};
 run(g,40,()=>{for(const u of foes)if(u.hp>0){u.hp=Math.max(u.hp,u.maxHp*.5);}stand(foes)/* only the shot is judged here, not the running */;for(const b of g.state.guns.air)if(b.kind==='ball'){most=Math.max(most,b.hit.length);if(b.force<.8&&b.vy>0)bounced++;}});assert.ok(q.fired>=3,'fired '+q.fired+' '+q.why);assert.ok(most>=2,'one ball struck '+most);assert.ok(bounced>0,'it bounced');const dead=foes.filter(u=>u.hp<=0).length;console.log('shots',q.fired,'most in one',most,'dead',dead,'of',foes.length);assert.ok(dead>=3,'dead '+dead);
 const {g:h}=field();clear(h);const same=men(h,32,-81,20,1,'spearman',8),few=placeGun(h,'cannon',0,{x:-77.5,z:90},Math.PI,men(h,2,-77,95,0,'gunner')),none=placeGun(h,'cannon',0,{x:-60,z:90},Math.PI,[]);few.shots.canister=0;run(h,40,()=>{for(const u of same)if(u.hp>0)u.hp=Math.max(u.hp,u.maxHp*.5);stand(same);});assert.equal(none.fired,0);assert.ok(few.fired<q.fired,`${few.fired} < ${q.fired}`);
});
test('a gun will not shoot through its own line, a howitzer shoots over it',()=>{
 const {g}=field({age:6});clear(g);men(g,30,-85,20,1,'spearman',15);men(g,30,-85,75,0,'spearman',15);const flat=placeGun(g,'cannon',0,{x:-78,z:92},Math.PI,men(g,6,-78,96,0,'gunner')),high=placeGun(g,'howitzer',0,{x:-74,z:100},Math.PI,men(g,6,-74,104,0,'gunner'));
 assert.ok(masked(g,flat,{x:-78,z:20,y:g.height(-78,20)+1}));assert.ok(!masked(g,high,{x:-78,z:20,y:g.height(-78,20)}));run(g,30);assert.equal(flat.fired,0,'held its fire');assert.ok(high.fired>=1,high.why);
});
test('canister close up tears a crowd; steel among the crew stops the gun, and a piece without its people is taken and turned round',()=>{
 const {g}=field();clear(g);const foes=men(g,24,-82,66,1,'spearman',12),q=placeGun(g,'cannon',0,{x:-77,z:90},Math.PI,men(g,6,-77,95,0,'gunner'));let used=0;run(g,14,()=>{used=GUNS.cannon.shots.canister-q.shots.canister;});assert.ok(used>=1,'canister');assert.ok(foes.filter(u=>u.hp<u.maxHp).length>=3,'struck '+foes.filter(u=>u.hp<u.maxHp).length);
 for(const u of g.state.units)if(u.team===0)u.hp=0;for(const u of foes)u.hp=0;const alive=men(g,8,-77,90,1);/* fresh people: how many of the torn crowd still stand is luck */alive.forEach((u,i)=>{u.x=q.x+1+i*.3;u.z=q.z+1;delete u.rout;delete u.withdraw;u.nerve=undefined;u.order='hold';u.target=null;});men(g,10,-80,150,0);
 run(g,14,()=>q.team===0||q.crew.length<2);assert.equal(q.team,1,'taken');assert.ok(q.crew.length>=2,'and served by those who took it');
});
test('shells burst among people behind a wall; a trebuchet brings the wall down',{timeout:200000},()=>{
 const {g}=field({place:'attack',age:4,armies:[army(10,[{kind:'trebuchet',count:2}]),army(10)]});assert.equal(g.state.guns.list.length,2);setEnemy(g,{...plainField(),place:'attack',age:4,enemy:'still'},'still');const walls=()=>g.state.buildings.filter(b=>b.team===1&&['stonewall','gate'].includes(b.type)),n=walls().length,hp=walls().reduce((s,b)=>s+b.hp,0);
 const w=walls().filter(b=>b.z>-10).sort((a,b)=>Math.abs(a.x-100)-Math.abs(b.x-100))[0];for(const q of g.state.guns.list){q.x=100+q.id%2*6;q.z=70;for(const u of crewOf(g,q)){u.x=q.x;u.z=q.z+3;}}gunOrder(g,g.state.units.filter(u=>u.team===0),{at:w});run(g,170);
 assert.ok(g.state.guns.list.some(q=>q.fired>0),g.state.guns.list.map(q=>q.why).join());assert.ok(walls().reduce((s,b)=>s+b.hp,0)<hp-250||walls().length<n,'the wall suffers');
});
test('told to go it is hitched, travels, is set down and laid again; told to hold it is silent; orders leave the foot to themselves',()=>{
 const {g}=field();clear(g);men(g,20,-80,-20,1);const crew=men(g,6,-77,115,0,'gunner'),foot=men(g,8,-60,110,0),q=placeGun(g,'cannon',0,{x:-77,z:110},Math.PI,crew);q.quiet=true;
 const left=gunOrder(g,[...crew,...foot],{move:{x:-77,z:80}});assert.equal(left.length,8);const seen=new Set();run(g,40,()=>{seen.add(q.phase);});assert.deepEqual([...seen].sort(),['ready','setting','travel']);assert.ok(Math.abs(q.z-80)<4,'at '+q.z);assert.equal(q.fired,0);
 assert.ok(crewOf(g,q).every(u=>Math.hypot(u.x-q.x,u.z-q.z)<9),'its people are with it');assert.ok(applyEngineCommand(g,{kind:'guns',unitIds:crew.map(u=>u.id),order:'free'}).accepted);run(g,25);assert.ok(q.fired>=1,q.why);assert.equal(gunCards(g,crew)[0].crew,6);
});
test('the armies of the setup bring their guns and nobody shoots before it begins; a save keeps pieces, crews and shot',()=>{
 const a=army(20,[{kind:'cannon',count:3},{kind:'mortar',count:1}]),{g,s}=field({armies:[a,army(20,[{kind:'cannon',count:2}])]});assert.equal(armySize(a),20+18+3);assert.ok(kindsAt(5).includes('cannon')&&!kindsAt(1).some(k=>GUNS[k])&&kindIn('trebuchet',5)==='mortar'&&kindIn('cannon',1)==='spearman');
 const line=g.state.units.filter(u=>u.team===0&&u.type!=='gunner'),front=Math.min(...line.map(u=>u.z));for(const q of g.state.guns.list.filter(q=>q.team===0)){assert.ok(q.z>front+1,'behind the line');assert.ok(q.kind!=='cannon'||!masked(g,q,{x:q.x,z:8,y:g.height(q.x,8)+1}),'and sees past it');}assert.equal(g.state.guns.list.length,6);assert.ok(g.state.guns.list.every(q=>q.crew.length===GUNS[q.kind].crew));
 run(g,20);assert.ok(g.state.guns.list.every(q=>q.fired===0));setEnemy(g,s,'attack');run(g,45);assert.ok(g.state.guns.list.filter(q=>q.fired>0).length>=3,g.state.guns.list.map(q=>q.kind+q.fired+(q.why??'')).join());
 const r=decodeGame(encodeGame(g));assert.equal(r.state.guns.list.length,g.state.guns.list.length);assert.deepEqual(r.state.guns.list.map(q=>q.crew),g.state.guns.list.map(q=>q.crew));assert.equal(reinforce(g,s,0,'cannon',2,{x:-75,z:100}),2);deployArmies(g,s);assert.equal(g.state.guns.list.length,6);assert.equal(rosterOf(g).startedAt,null);assert.equal(resultOf(g),null);
});
test('a raid finds a village: some come from behind for goods and people, houses burn, and the end says what it cost; a stormed town falls and the men stop',{timeout:200000},()=>{
 const play=(place,go)=>{const s={...plainField(),place,armies:fairArmies(place),enemy:usualEnemy(place)},g=buildField(s);g.fieldPlace=place+2;setEnemy(g,s);go?.(g);let fire=0;run(g,260,()=>{fire=Math.max(fire,g.state.fires?.burning.length??0);return resultOf(g)?false:true;});return{g,fire,end:resultOf(g)};};
 const a=play('land');assert.equal(rosterOf(a.g).folk.length,14);assert.ok(a.fire>0,'something burns');assert.ok(a.end,'it ends');assert.match(a.end.story,/raiders are gone|village is theirs/);assert.ok(raidCost(a.g).houses===9);
 const b=play('attack',g=>{for(const u of rosterOf(g).mine)g.selectEntity(u,true);g.issueAssault(g.state.buildings.find(b=>b.type==='townhall'));});assert.ok(b.end,'the storm ends');if(b.end.won){standEasy(b.g);assert.ok(rosterOf(b.g).mine.filter(u=>u.hp>0&&!u.rout&&!u.withdraw&&!u.prisoner).every(u=>u.order==='hold'));}
});

test('a stone, a ball and a shell hurt all who stand round where they land, friends too, less farther out, and throw them down for a moment',()=>{
 const {g}=field();for(const [kind,shot] of [['stoneThrower','stone'],['cannon','ball'],['mortar','shell']]){let mid=0,out=0,friends=0,down=0;
  for(let n=0;n<14;n++){clear(g);const q=placeGun(g,kind,0,{x:-77,z:120},Math.PI,men(g,6,-77,125,0,'gunner')),r=GUNS[kind].spray??GUNS[kind].burst,ring=(d,team)=>[0,1,2,3].map(i=>{const u=g.spawnUnit('spearman',-80+Math.cos(i*1.57+.8)*d,30+Math.sin(i*1.57+.8)*d,team);u.militia=true;u.order='hold';return u;});
   const near=ring(r*.32,1),far=ring(r*.85,1),own=ring(r*.45,0),y=g.height(-80,30);g.state.guns.air.push({id:900+n,gun:q.id,team:0,foe:1,kind:shot,by:kind,x:-80,y:y+2.2,z:30,vx:0,vy:-14,vz:0,force:1,hit:[],at:g.state.time});
   for(let i=0;i<8;i++){g.state.paused=false;g.step(.05);down+=[...near,...own].filter(u=>u.floored).length;}const loss=l=>l.reduce((s,u)=>s+1-Math.max(0,u.hp)/u.maxHp,0)/l.length;mid+=loss(near);out+=loss(far);friends+=loss(own);}
  assert.ok(mid>out*1.3&&mid>.5,`${kind}: middle ${mid.toFixed(2)} edge ${out.toFixed(2)}`);assert.ok(friends>.3,kind+' friends '+friends.toFixed(2));assert.ok(down>0,kind+' throws them down');}
});
