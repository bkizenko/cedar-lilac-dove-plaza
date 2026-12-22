// AUTO2: founding sites must be reachable on foot. A ring spot across a river is not suggested, a hand-picked one is refused before the
// hall is paid for, and a paid founding that stays at clearing is given up and refunded (never a paid hall left unbuildable).
import test from 'node:test';import assert from 'node:assert/strict';
import {foundHearth} from '../src/game/settlements/foundingCard.ts';
import {suggestSite} from '../src/game/settlements/volunteers.ts';
import {siteReachable,walkRouteMetres} from '../src/game/settlements/siteReach.ts';
import {pendingSitePreparation,reviewSitePreparations,FOUNDING_STALL_SECONDS} from '../src/game/sitePreparation.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

/** Cut the walk grid along a north-south band x in [x0,x1] for |z| < half (a river with dry ends far away). */
const river=(g,x0,x1,half)=>{const W=g.walkW,c=g.world.size/W;for(let iz=0;iz<W;iz++)for(let ix=0;ix<W;ix++){const x=-g.world.size/2+(ix+.5)*c,z=-g.world.size/2+(iz+.5)*c;if(x>=x0&&x<=x1&&Math.abs(z)<half)g.walk[iz*W+ix]=0;}};
const trees=(g,s)=>{for(const [dx,dz] of [[13,0],[13,6],[13,-6],[-13,0],[-13,6],[-13,-6]])g.state.trees.push({kind:'tree',maxAmt:60,x:s.x+dx,z:s.z+dz,amount:60,id:g.id()});};

test('walkRouteMetres follows the dry route: straight on open ground, a long detour round a river, null when cut off',()=>{
 const{g,cap}=realmFixture();g.exploredAt=()=>true;
 const a={x:-260,z:40},b={x:-150,z:40};
 const open=walkRouteMetres(g,a,b);assert.ok(open>=105&&open<=125,String(open));assert.ok(siteReachable(g,a,b));
 river(g,-210,-200,200);const detour=walkRouteMetres(g,a,b);assert.ok(detour>open*2,`detour ${detour}`);assert.ok(!siteReachable(g,a,b));
 river(g,-210,-200,1e6);assert.equal(walkRouteMetres(g,a,b),null);
});

test('suggestSite never picks ground across a river when dry ground is on the near bank',()=>{
 const{g,cap}=realmFixture();g.exploredAt=()=>true;g.placementIssue=()=>null;river(g,cap.x+60,cap.x+70,160);
 const s=suggestSite(g,cap);assert.ok(s,'some site is found');assert.ok(siteReachable(g,cap,s),`site ${s.x},${s.z} must be reachable`);
});

test('foundHearth refuses a site with no dry route and takes no payment',()=>{
 const{g,cap}=realmFixture();g.exploredAt=()=>true;g.tribe(0).wood=500;g.tribe(0).stone=300;
 const site={x:cap.x+110,z:20};trees(g,site);river(g,cap.x+60,cap.x+70,1e6);
 const before=g.tribe(0).wood,n=g.state.buildings.length;
 const r=foundHearth(g,site,'town');assert.equal(r.ok,false);assert.match(r.reason,/dry route/);assert.equal(g.tribe(0).wood,before);assert.equal(g.state.buildings.length,n);
});

test('a founding that is still clearing long after it was paid is cancelled, refunded, and its people go home',()=>{
 const{g,cap}=realmFixture();g.exploredAt=()=>true;g.tribe(0).wood=500;g.tribe(0).stone=300;
 const site={x:-260,z:170};trees(g,site);for(const [dx,dz] of [[2,2],[-2,-2]])g.state.trees.push({kind:'tree',maxAmt:60,x:site.x+dx,z:site.z+dz,amount:60,id:g.id()});
 const woodBefore=g.tribe(0).wood,stoneBefore=g.tribe(0).stone;
 const r=foundHearth(g,site,'town');assert.ok(r.ok,r.reason);
 const hall=g.state.buildings.find(b=>b.id===r.hall);assert.ok(pendingSitePreparation(hall));assert.ok(g.tribe(0).wood<woodBefore);
 reviewSitePreparations(g,true);assert.ok(hall.hp>0,'too early to give up');
 g.state.time+=FOUNDING_STALL_SECONDS+1;
 reviewSitePreparations(g,true);
 assert.equal(hall.hp,0);assert.equal(g.tribe(0).wood,woodBefore);assert.equal(g.tribe(0).stone,stoneBefore);
 assert.ok(!g.state.units.some(u=>u.homeHall===hall.id),'nobody keeps a dead hall as home');
 assert.match(g.state.lifeHistory.at(-1).text,/clearing stalled.*refunded/);
});
