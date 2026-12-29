// Fights on the water, pirates and what rulers do about them. Real crews, real hulls, real goods.
import test from 'node:test';import assert from 'node:assert/strict';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {launchRiverboat,boatCrew} from '../src/game/boats.ts';
import {boatClass} from '../src/game/boatClasses.ts';
import {proposeTradeOffer,answerTradeOffer,tradeStock} from '../src/game/tradeNeeds.ts';
import {PLAN_TEMPLATES} from '../src/game/ships/sections.ts';
import {ramBlow} from '../src/game/navalFleet.ts';
import {windDrive} from '../src/game/boats.ts';
import {sailingWind} from '../src/game/boatSailing.ts';
import {chosenShips,shipsAttack} from '../src/game/sea/orders.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {ensureSea,payPirates,hirePirates,piratePrice,seaLosses,bandPeople} from '../src/game/sea/pirates.ts';
import {ensureNaval} from '../src/game/navalPorts.ts';
import {seaThreat,shipMight} from '../src/game/sea/war.ts';
import {embarkHost,seaWay} from '../src/game/sea/landings.ts';
import {manShip,sendShip,seaTasks,seaDanger} from '../src/game/sea/navy.ts';
import {waterNavigation} from '../src/game/waterNavigation.ts';
import {SEGS} from '../src/game/constants.ts';
import {channel,shape as banks} from './helpers/channel-villages.mjs';

/** The channel opens into a wide sea to the west and north-west. */
function shape(g){const size=g.world.size;banks(g);for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const px=x/SEGS*size-size/2,pz=z/SEGS*size-size/2;if(px<-25&&px>-300&&pz>-8&&pz<220)g.world.heights[z*(SEGS+1)+x]=g.world.waterY-3;}g.rebuildWalk();waterNavigation(g,true);}
function sea(){const g=channel();shape(g);g.state.conflict='balanced';return g;}
function ship(g,plan,team,x,z,crew,type='spearman'){const spec=boatClass({planId:plan}),t=PLAN_TEMPLATES[plan],id=g.id(),b={id,team,dock:g.state.buildings.find(b=>b.team===team&&b.type==='dock')?.id??id,x,z,y:g.waterAt(x,z)+.16,facing:0,hp:spec.maxHp,capacity:spec.seats,hullClass:t.baseHull,planId:plan};(g.state.boats??=[]).push(b);
 for(let i=0;i<crew;i++){const u=g.spawnUnit(type,x,z,team);if(type!=='worker')u.militia=true;if(type==='archer')u.arrows=20;u.boat={id,phase:'aboard'};Object.assign(u,{x,z,y:b.y});u.haulage='canoe';u.order='hold';if(!i)b.captain=u.id;}return b;}
function run(g,seconds,done=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!done()){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);return done();}
const alive=(g,b)=>g.state.boats.find(x=>x.id===b.id&&x.hp>0);

test('sea-fight: two enemy ships find each other and one side wins by blows that land on people and hulls',{timeout:200000},()=>{
 const g=sea();ensureNaval(g);declareSocietyHostility(g,1,2);const a=ship(g,'longship',1,-60,60,14),b=ship(g,'longship',2,-60,95,9);a.war={v:1,kind:'hunt',target:b.id,until:1e9,own:true};const men=()=>g.state.units.filter(u=>u.hp>0&&(u.boat?.id===a.id||u.boat?.id===b.id)).length,before=men();
 assert.ok(run(g,240,()=>!alive(g,b)||alive(g,b).team===1),`hp ${b.hp}`);assert.ok(men()<before,'people fell');assert.ok(alive(g,a),'the stronger crew is afloat');decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
});
test('sea-archers: bowmen aboard hit the other crew from a distance',{timeout:200000},()=>{
 const g=sea();declareSocietyHostility(g,1,2);const a=ship(g,'longCanoe',1,-60,60,10,'archer'),b=ship(g,'logRaft',2,-60,78,3,'spearman'/* unarmed rowers are not shot at */);const hp=()=>g.state.units.filter(u=>u.boat?.id===b.id).reduce((n,u)=>n+Math.max(0,u.hp),0),was=hp();run(g,40,()=>hp()<was);assert.ok(hp()<was);
});
test('sea-ram: a galley runs into an enemy hull and breaks it',{timeout:200000},()=>{
 const g=sea();ensureNaval(g);declareSocietyHostility(g,1,2);const a=ship(g,'warGalley',1,-60,40,16),b=ship(g,'cog',2,-60,100,6);const was=b.hp;run(g,120,()=>b.hp<was*.95||b.team===1);assert.ok(b.hp<was*.95||b.team===1,`${b.hp} of ${was}`);
});
test('sea-pirates: they take a cargo without killing a crew that cannot fight; paid, they leave our ships alone; hired, they go after others',{timeout:240000},()=>{
 const g=sea();ensureNaval(g);assert.ok(launchRiverboat(g,g.state.buildings.find(b=>b.team===1&&b.type==='dock'),undefined));Object.assign(g.tribe(1),{wood:3000});const r=proposeTradeOffer(g,1,2,'wood','stone',60);assert.ok(r.ok,r.reason);r.offer.firm=true;answerTradeOffer(g,r.offer.id,true,false);const o=r.offer;
 const hut=g.makeBld('hut',-120,-20,3);hut.build=1;hut.raiderCamp=true;g.state.buildings.push(hut);g.rebuildWalk();waterNavigation(g,true);const s=ensureSea(g.state);run(g,400,()=>o.water.leg==='out');const p=ship(g,'longCanoe',3,-40,20,8);for(const u of g.state.units)if(u.boat?.id===p.id)u.homeCamp=hut.id;
 const band={id:g.id(),name:'Reef Kin',hut:hut.id,ship:p.id,since:0,phase:'out',at:g.state.time,taken:0,purse:50,robberies:0,paid:{},known:[]};s.pirates.push(band);
 const merchant=g.state.boats.find(b=>b.team===1),crew=[...o.carriers];merchant.x=-100;merchant.z=90;for(const u of boatCrew(g,merchant.id)){u.x=-100;u.z=90;}band.at=g.state.time;p.x=merchant.x+11;p.z=merchant.z-12;/* on her course: no ship spins on the spot */for(const u of boatCrew(g,p.id)){u.x=p.x;u.z=p.z;}p.war={v:1,kind:'hunt',target:merchant.id,until:g.state.time+300};
 assert.ok(run(g,120,()=>band.robberies>0),`${band.phase}`);assert.ok(crew.every(id=>g.state.units.find(u=>u.id===id)?.hp>0),'nobody was killed for wood');assert.ok(o.lostAmount>0);assert.ok(seaLosses(g,1)>0);assert.ok(p.prize?.length||band.purse>50);
 assert.ok(run(g,300,()=>band.phase==='rest'),band.phase);assert.ok(bandPeople(g,band).length>=6);
 const wood=tradeStock(g,1,'wood'),price=piratePrice(g,band,1);assert.ok(price.pay);if(!(band.paid[1]>g.state.time))assert.ok(payPirates(g,band.id,1).accepted);/* a people robbed often enough has already paid by itself */assert.ok(tradeStock(g,1,'wood')<=wood&&band.paid[1]>g.state.time);assert.equal(payPirates(g,band.id,1).accepted,false);
 Object.assign(g.tribe(2),{wood:2000});assert.ok(hirePirates(g,band.id,2,1).accepted);assert.equal(band.hired.against,1);decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
});
test('sea-turn: an unarmed merchant turns back from a stronger enemy instead of sailing into it',()=>{
 const g=sea(),a=ship(g,'logRaft',1,-60,60,2,'worker'),b=ship(g,'longship',3,-60,100,12);assert.equal(seaThreat(g,a)?.id,b.id);assert.equal(seaThreat(g,b),undefined);assert.ok(shipMight(g,b,boatCrew(g,b.id))>shipMight(g,a,boatCrew(g,a.id))*3);
});
test('sea-navy: a people mans its ship from the people who are there, arms them from the stores, and sends it to an enemy harbour',{timeout:200000},()=>{
 const g=sea();for(let i=0;i<14;i++)g.spawnUnit('worker',10+i*2,-20,1).order='idle';g.tribe(1).spears=20;declareSocietyHostility(g,1,2);const b=ship(g,'longship',1,0,-3,0);
 assert.ok(seaDanger(g,1)>0);const tasks=seaTasks(g,b);assert.ok(tasks.some(t=>t.kind==='hold'),JSON.stringify(tasks));const n=manShip(g,b);assert.ok(n>=4,`${n}`);assert.equal(20-g.tribe(1).spears,n);sendShip(g,b,tasks.find(t=>t.kind==='hold'));
 assert.ok(run(g,200,()=>boatCrew(g,b.id).length>=n-2&&boatCrew(g,b.id).every(u=>u.boat.phase==='aboard')&&Math.hypot(b.x-b.war?.x,b.z-b.war?.z)<16),'lies before the harbour');
});
test('sea-landing: a host with no dry way goes in the ships, fights ashore, and the ships bring the living home',{timeout:240000},()=>{
 const g=sea();declareSocietyHostility(g,1,2);const b=ship(g,'longship',1,0,-3,0),hall=g.state.buildings.find(b=>b.team===2&&b.type==='townhall'),host=[];for(let i=0;i<12;i++){const u=g.spawnUnit('spearman',8+i,-20,1);u.militia=true;u.order='hold';host.push(u);}
 const way=seaWay(g,1,hall);assert.ok(way&&way.seats>=12);const gone=embarkHost(g,host,way);assert.equal(gone.length,12);for(const u of gone){u.massRaidTarget=hall.id;}
 assert.ok(run(g,200,()=>host.filter(u=>u.hp>0&&!u.boat&&u.z>5).length>=8),'ashore on their side');decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 run(g,20);g.state.societyRelations=[];for(const t of g.state.tribes)if(t.id!==3)t.hostile=false;for(const u of host){u.massRaidTarget=undefined;u.pillage=-1;u.target=null;u.order='idle';}hall.hp=0;for(const u of g.state.units)if(u.team===2)u.hp=0;
 assert.ok(run(g,400,()=>host.filter(u=>u.hp>0).every(u=>!u.boat&&u.z<-5)),host.filter(u=>u.hp>0).map(u=>`${u.z|0} ${u.boat?.phase??'land'} ${u.workReason}`).join()+JSON.stringify(b.war));
});
test('sea-beak: a blow in the side is the worst, one bow to bow the least, and it hurts the striker too',()=>{
 const g=sea();ensureNaval(g);const a=ship(g,'warGalley',1,-60,40,16),b=ship(g,'warGalley',2,-60,60,16),side=ramBlow(g,a.id,b.id,3,Math.PI/2),bow=ramBlow(g,a.id,b.id,3,Math.PI),tail=ramBlow(g,a.id,b.id,3,0);
 assert.ok(side.damage>tail.damage*1.6&&tail.damage>bow.damage*1.5,`${side.damage} ${tail.damage} ${bow.damage}`);assert.ok(bow.recoil/bow.damage>side.recoil/side.damage*3);
});
test('sea-round: a galley facing another goes round and strikes her side; broken oars slow a ship and are replaced',{timeout:200000},()=>{
 const g=sea();ensureNaval(g);declareSocietyHostility(g,1,2);const a=ship(g,'warGalley',1,-100,40,18),b=ship(g,'cog',2,-100,90,6);b.facing=Math.PI;const was=b.hp;assert.ok(run(g,150,()=>b.hp<was-20||b.team===1),`${b.hp} of ${was}`);
 const c=ship(g,'longship',1,-200,60,12),whole=windDrive(g,c,0);c.oars=.3;assert.ok(windDrive(g,c,sailingWind(g,c).directionRadians+Math.PI)<1);assert.ok(windDrive(g,c,0)<=whole);run(g,300,()=>c.oars===undefined);assert.equal(c.oars,undefined);
});
test('sea-wind: oars go against the wind, a sail alone hardly does',()=>{
 const g=sea(),galley=ship(g,'warGalley',1,-60,40,16),cog=ship(g,'cog',1,-60,70,6),down=sailingWind(g,cog).directionRadians,up=down+Math.PI;
 assert.ok(windDrive(g,cog,down)>windDrive(g,cog,up)*1.6);assert.ok(windDrive(g,galley,up)>windDrive(g,cog,up)*1.5);
});
test('sea-bridge: a boarding galley holds a ship fast and takes her; the prize sails home',{timeout:240000},()=>{
 const g=sea();ensureNaval(g);declareSocietyHostility(g,1,2);const a=ship(g,'bridgeGalley',1,-60,60,18),b=ship(g,'longship',2,-60,80,7);assert.ok(run(g,240,()=>b.team===1||b.hp<=0),`${b.hp}`);assert.equal(b.team,1,'taken, not sunk');assert.ok(a.hp>0);assert.equal(b.war?.kind,'home');
});
test('sea-engines: deck catapults hurt a ship from beyond bowshot',{timeout:200000},()=>{
 const g=sea();ensureNaval(g);declareSocietyHostility(g,1,2);const a=ship(g,'engineGalley',1,-60,40,16),b=ship(g,'cog',2,-60,76,6);b.captain=undefined;const was=b.hp;assert.ok(run(g,40,()=>b.hp<was));assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>25,'she keeps off');
});
test('sea-hand: the player picks ships by their crews; they keep a line, attack together, obey a call to get away, and put soldiers ashore',{timeout:240000},()=>{
 const g=sea();ensureNaval(g);for(const u of g.state.units)u.selected=false;const a=ship(g,'longship',0,-80,60,10),b=ship(g,'longship',0,-100,60,10),e=ship(g,'longCanoe',3,-90,150,6);e.captain=undefined;g.vision.fill(2);
 for(const u of g.state.units)if(u.boat?.id===a.id||u.boat?.id===b.id)u.selected=true;assert.deepEqual(chosenShips(g).map(x=>x.id),[a.id,b.id]);
 g.issueMove(-90,120);const cap=x=>g.state.units.find(u=>u.id===x.captain),gap=Math.hypot(cap(a).tx-cap(b).tx,cap(a).tz-cap(b).tz);assert.ok(gap>9,`apart ${gap}`);
 run(g,2);assert.equal(a.war,undefined,'they sail on past the enemy as told');g.vision.fill(2);{const r=shipsAttack(g,chosenShips(g),e.id);assert.ok(r.accepted,r.reason);};assert.ok(run(g,200,()=>e.hp<=0||e.team===0),`${e.hp}`);
 for(const x of [a,b])if(x.hp>0)delete x.war;const shore={x:-60,z:-14};for(let z=-8;z>-30;z--)if(g.walkable(shore.x,z)&&g.height(shore.x,z)>g.waterAt(shore.x,z)+.4){shore.z=z;break;}
 for(const u of g.state.units)u.selected=u.boat?.id===a.id;g.issueMove(shore.x,shore.z);assert.equal(a.war?.kind,'land',JSON.stringify(shore));assert.ok(run(g,240,()=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.selected&&!u.boat).length>=3),'ashore '+JSON.stringify([a.x,a.z,a.war,shore,g.state.units.filter(u=>u.selected).map(u=>[u.hp|0,u.x|0,u.z|0,u.boat?.phase,u.order,u.workReason])]));
});

test('sea-campaign: a declared war with no dry way sends one host over in the ships; it gathers on the beach, marches as one and storms',{timeout:300000},async()=>{
 const {tickRivalInvasion}=await import('../src/game/rivalInvasion.ts');void tickRivalInvasion;
 const g=sea();declareSocietyHostility(g,1,2);ship(g,'longship',1,0,-3,0);const hall=g.state.buildings.find(b=>b.team===2&&b.type==='townhall'),host=[];
 for(let i=0;i<14;i++){const u=g.spawnUnit('spearman',8+i,-20,1);u.militia=true;u.order='hold';host.push(u);}
 const way=seaWay(g,1,hall),gone=embarkHost(g,host,way);assert.ok(gone.length>=10);const now=g.state.time,home={...g.campOf(1)};
 g.state.rivalInvasion={version:1,campaigns:[{id:g.id(),team:1,target:2,hallId:hall.id,x:hall.x,z:hall.z,phase:'marching',since:now,createdAt:now,reason:'grievance',armyIds:gone.map(u=>u.id),initialArmy:gone.length}]};
 const c=()=>g.state.rivalInvasion.campaigns[0];run(g,3);assert.equal(c().phase,'marching');assert.equal(c().shore,undefined,'at sea nobody orders them about');assert.ok(gone.every(u=>u.boat),'all keep their seats');
 assert.ok(run(g,220,()=>!!c().shore),'landed');assert.ok(Math.hypot(c().shore.x-home.x,c().shore.z-home.z)>20&&c().shore.z>0,JSON.stringify(c().shore));assert.ok(gone.filter(u=>u.hp>0).every(u=>u.host===c().id));
 decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const foe=g.isFoe.bind(g);g.isFoe=(a,b)=>a>0&&b>0&&a!==b&&a+b===3||foe(a,b); // the rulers may not call it off half way
 assert.ok(run(g,300,()=>(c().stage==='halt'||c().stage==='storm'||c().phase==='siege')),c().stage+' '+c().phase+' '+(c().outcome??''));assert.ok(gone.filter(u=>u.hp>0&&!u.boat).length>=6,'they did not run back to the ships');
});
