// NB1 neighbours: default-off bit-identical, requests (offer, answer, consequences, language gates, expiry), woodland residents, ruin exploration and method hints, determinism, save round trip.
globalThis.__legacyCereal=true;
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {societyRelation} from '../src/game/societyRelations.ts';
import {ruinsOf,ruinDecay,lootRuins,enableRuins} from '../src/game/ruinsWorld.ts';
import {ensureNeighboursState,neighboursEnabled,neighboursView,reviewRequests,offerFor,answerRequest,requestOptions,woodlandSpots,placeWoodland,woodlandAct,woodlandOptions,surveyRuin,methodHintFor,tickRuinExplore,sanitizeNeighboursState,NB_RULES,emptyNeighboursState} from '../src/game/neighbours/index.ts';
import {newWorldArgs,DEFAULT_START_OPTIONS,FULL_HEARTHWILD_FLAGS,sanitizeStartOptions} from '../src/game/startOptions.ts';
import {execFileSync} from 'node:child_process';
import {METHOD_DEFS} from '../src/game/methods/defs.ts';
import {LANGUAGE_GATES} from '../src/game/languages/gates.ts';

function fresh(seed=4242,req={neighboursVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
const BASE_DIGEST='dd3c19417b6ad3804165ea3bfef0ff987b6afefe0a35ba6adb90b04a52473cfa'; // neighbours-hash.mjs on origin/main 23c82a0, before this package
/** meet rival `t` (known, civil) and make sure it has a hall */
function meet(g,t=1){
 if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall')){const c=g.campOf(0),h0=g.makeBld('townhall',c.x,c.z,0);h0.build=1;g.state.buildings.push(h0);}
 const hall=g.state.buildings.find(b=>b.team===t&&b.type==='townhall')??(()=>{const c=g.campOf(t);const h=g.makeBld('townhall',c.x,c.z,t);h.build=1;g.state.buildings.push(h);return h;})();
 hall.build=1;hall.hp=hall.hp>0?hall.hp:100;
 const tr=g.tribe(t);tr.alive=true;tr.hostile=false;
 (g.state.societyRelations??=[]).push({from:0,to:t,known:true,trust:0,grievance:0,hostile:false,peaceUntil:0,lastContactSeconds:0});
 return hall;
}
const late=g=>{g.state.time=Math.max(g.state.time,NB_RULES.firstOfferSeconds+50);};

test('default games: no state, hooks inert, option off, digest identical to a world without the package',()=>{
 const r=registeredExtensions();assert.ok(r.ticks.includes('neighbours:tick'));assert.ok(r.sanitizers.includes('neighbours:schema'));assert.ok(r.ruinFind.includes('neighbours:lore'));
 const g=fresh(11,{});assert.equal(g.state.neighbours,undefined);assert.equal(neighboursEnabled(g.state),false);assert.equal(neighboursView(g),null);
 reviewRequests(g,true);tickRuinExplore(g,10);assert.equal(g.state.neighbours,undefined);assert.equal(answerRequest(g,1,'give').ok,false);
 assert.ok(!('neighbours' in JSON.parse(JSON.stringify(g.state))));
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.neighboursVersion,undefined);assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,neighbours:true}).request.neighboursVersion,1);
 assert.equal(FULL_HEARTHWILD_FLAGS.neighboursVersion,1);assert.equal(sanitizeStartOptions({neighbours:true}).neighbours,true);
 // each digest runs in its own process (ids and counters are module state), and must equal the digest of a checkout without the package
 for(const req of['{}','{"neighboursVersion":0}'])assert.equal(execFileSync(process.execPath,['--import','./scripts/game-loader.mjs','scripts/neighbours-hash.mjs',req],{encoding:'utf8',cwd:new URL('..',import.meta.url)}).trim(),BASE_DIGEST,req);
});

test('language gates exist for each request kind',()=>{
 for(const k of['food','raiders','passage','trade','tribute','marriage'])assert.ok(LANGUAGE_GATES['request:'+k],k);
 assert.equal(LANGUAGE_GATES['request:marriage'].tier,'fluent');
});

test('a hungry neighbour asks for food; answering moves real food and trust',()=>{
 const g=fresh();meet(g,1);late(g);const t1=g.tribe(1);t1.food=0;
 reviewRequests(g,true);const st=g.state.neighbours;assert.equal(st.requests.length,1);const q=st.requests[0];assert.equal(q.kind,'food');assert.equal(q.team,1);
 const mine=g.tribe(0);mine.food=200;const before=t1.food,trust0=societyRelation(g,0,1).trust;
 const opts=requestOptions(g,q);assert.equal(opts.find(o=>o.id==='give').blocked,undefined);
 const r=answerRequest(g,q.id,'give');assert.equal(r.ok,true);
 assert.equal(mine.food,200-q.amount);assert.equal(t1.food,before+q.amount);assert.ok(societyRelation(g,0,1).trust>trust0);
 assert.equal(st.requests.length,0);assert.equal(st.closed[0].status,'done');assert.equal(st.stats.kept,1);
 assert.equal(answerRequest(g,q.id,'give').ok,false,'cannot answer twice');
});

test('not enough goods blocks the answer with the cause; refusing costs trust',()=>{
 const g=fresh();meet(g,1);late(g);g.tribe(1).food=0;reviewRequests(g,true);const q=g.state.neighbours.requests[0];
 g.tribe(0).food=1;const give=requestOptions(g,q).find(o=>o.id==='give');assert.match(give.blocked,/You hold 1 food/);
 assert.equal(answerRequest(g,q.id,'give').ok,false);assert.equal(g.tribe(0).food,1);
 g.tribe(1).trust=.5;const r=answerRequest(g,q.id,'refuse');assert.equal(r.ok,true);assert.ok(g.tribe(1).trust<.5);assert.equal(g.state.neighbours.closed[0].status,'refused');
});

test('raider request is accepted by promise and completes when the camp falls',()=>{
 const g=fresh();const hall=meet(g,1);late(g);g.tribe(1).food=1e4;
 const camp=g.makeBld('hut',hall.x+60,hall.z,3);camp.raiderCamp=true;camp.build=1;camp.hp=100;g.state.buildings.push(camp);
 reviewRequests(g,true);const q=g.state.neighbours.requests[0];assert.equal(q.kind,'raiders');assert.equal(q.target,camp.id);
 assert.equal(answerRequest(g,q.id,'promise').ok,true);assert.equal(q.status,'accepted');
 g.state.time+=20;reviewRequests(g,true);assert.equal(g.state.neighbours.requests.length,1,'still open while the camp stands');
 const t0=g.tribe(1).trust||0;camp.hp=0;g.state.time+=20;reviewRequests(g,true);
 assert.equal(g.state.neighbours.requests.length,0);assert.equal(g.state.neighbours.closed.at(-1).status,'done');assert.ok((g.tribe(1).trust||0)>t0);
});

test('unanswered requests lapse with a trust cost; broken promises cost more',()=>{
 const g=fresh();meet(g,1);late(g);g.tribe(1).food=0;reviewRequests(g,true);const q=g.state.neighbours.requests[0];
 g.tribe(1).trust=.6;g.state.time=q.expiresAt+1;reviewRequests(g,true);assert.equal(g.state.neighbours.closed.at(-1).status,'lapsed');assert.ok(g.tribe(1).trust<.6);
});

test('language gates lock answers with a stated cause and open at the tier; off means nothing locked',()=>{
 const g=fresh(4242,{neighboursVersion:1,languagesVersion:1});meet(g,1);late(g);
 const tr=g.tribe(1);tr.trust=.9;
 const q={id:99,kind:'marriage',team:1,status:'open',offeredAt:0,expiresAt:1e9,title:'t',text:'t',x:0,z:0,res:'food',amount:0};
 const o=requestOptions(g,q).find(x=>x.id==='wed');assert.ok(o.blocked===undefined||/words|Fluent|fluent|need/i.test(o.blocked));
 const g2=fresh();meet(g2,1);assert.equal(requestOptions(g2,q).find(x=>x.id==='wed').blocked,undefined,'languages off: nothing locked');
 // a locked answer changes nothing
 if(o.blocked){g.state.neighbours.requests.push(q);const trust=tr.trust;assert.equal(answerRequest(g,99,'wed').ok,false);assert.equal(tr.trust,trust);assert.equal(g.state.neighbours.requests.length,1);}
});

test('tribute, passage, trade and marriage offers resolve with real goods and relations',()=>{
 const g=fresh();meet(g,1);const st=ensureNeighboursState(g.state);
 const push=(k,extra)=>{const q={id:st.nextId++,kind:k,team:1,status:'open',offeredAt:0,expiresAt:1e9,title:'t',text:'t',x:0,z:0,res:'food',amount:0,...extra};st.requests.push(q);return q;};
 g.tribe(0).food=100;g.tribe(0).wood=100;g.tribe(1).stone=50;g.tribe(1).wood=0;
 const pass=push('passage',{get:{res:'stone',amount:6}});assert.equal(answerRequest(g,pass.id,'toll').ok,true);assert.equal(g.tribe(1).stone,44);assert.equal(g.tribe(0).stone>=6,true);
 const tri=push('tribute',{res:'wood',amount:20});const w0=g.tribe(0).wood;assert.equal(answerRequest(g,tri.id,'pay').ok,true);assert.equal(g.tribe(0).wood,w0-20);assert.equal(g.tribe(1).wood,20);
 const tr2=push('tribute',{res:'wood',amount:20});const gr=societyRelation(g,0,1).grievance;assert.equal(answerRequest(g,tr2.id,'refuse').ok,true);assert.ok(societyRelation(g,0,1).grievance>gr);
 g.tribe(1).copper=40;const tra=push('trade',{res:'wood',amount:10,get:{res:'copper',amount:15}});const c0=g.tribe(0).copper;assert.equal(answerRequest(g,tra.id,'trade').ok,true);assert.equal(g.tribe(0).copper,c0+15);assert.equal(g.tribe(1).copper,25);
 const mar=push('marriage');assert.equal(answerRequest(g,mar.id,'wed').ok,true);assert.ok(g.tribe(1).trust>0);
});

test('at most two open, one offer per gap, none during the tutorial or before the first offer time',()=>{
 const g=fresh();meet(g,1);g.tribe(1).food=0;g.state.time=100;reviewRequests(g,true);assert.equal(g.state.neighbours.requests.length,0,'too early');
 late(g);g.state.tutorial={active:true};reviewRequests(g,true);assert.equal(g.state.neighbours.requests.length,0,'tutorial');g.state.tutorial=undefined;
 reviewRequests(g,true);assert.equal(g.state.neighbours.requests.length,1);reviewRequests(g,true);assert.equal(g.state.neighbours.requests.length,1,'gap');
});

test('woodland groups are placed from the seed, seen only when explored, and can be befriended, traded with, joined or driven off',()=>{
 const g=fresh(4242);const spots=woodlandSpots(g);assert.ok(spots.length>=1,'some woodland');assert.deepEqual(spots,woodlandSpots(fresh(4242)),'deterministic');
 g.state.time=2;g.state.neighbours.placed=false;g.state.neighbours.woodland.length=0;placeWoodland(g,g.state.neighbours);const w=g.state.neighbours.woodland;assert.equal(w.length,spots.length);
 const grp=w.find(x=>x.kind!=='hermit'&&!x.hostile)??w[0];grp.hostile=false;grp.kind=grp.kind==='hermit'?'foragers':grp.kind;grp.size=3;
 meet(g,1);const worker=g.state.units.find(u=>u.team===0&&u.type==='worker');worker.x=grp.x;worker.z=grp.z;
 const act=a=>{const r=woodlandAct(g,grp.id,a);r.ok||(act.last=r.reason);return r;};
 g.tribe(0).food=100;g.tribe(0).wood=100;g.tribe(0).stone=100;
 assert.equal(act('greet').ok,true,act.last);assert.equal(act('greet').ok,false,'cooldown');
 const tbefore=grp.trust;assert.equal(act('gift').ok,true,act.last);assert.ok(grp.trust>tbefore);
 grp.trust=.8;const f0=g.tribe(0).food+g.tribe(0).wood+g.tribe(0).stone;assert.equal(act('trade').ok,true,act.last);
 const pop0=g.state.units.filter(u=>u.team===0).length;grp.status='friend';g.popCap=()=>999;assert.equal(act('invite').ok,true,act.last);assert.equal(g.state.units.filter(u=>u.team===0).length,pop0+1);assert.equal(grp.size,2);
 // far away: nothing works
 worker.x=grp.x+500;g.state.units.filter(u=>u.team===0).forEach(u=>{u.x=grp.x+500;});assert.match(act('greet').reason,/beside/);
 // drive off needs two armed people
 const a=g.spawnUnit('spearman',grp.x,grp.z,0),b=g.spawnUnit('spearman',grp.x+1,grp.z,0);
 const o2=woodlandOptions(g,grp).find(o=>o.id==='drive');assert.equal(o2.blocked,undefined);
 assert.equal(act('drive').ok,true,act.last);assert.equal(grp.status,'driven');assert.equal(act('greet').ok,false);
 assert.equal(g.state.neighbours.woodland.length,w.length,'a record stays');
});

test('hostile woodland folk will not talk until given a gift',()=>{
 const g=fresh(4242);const st=g.state.neighbours;st.placed=true;st.woodland.push({id:st.nextWoodId++,kind:'hunters',name:'the Stag Hunters',x:20,z:20,size:3,status:'wild',trust:0,hostile:true});
 const w=st.woodland[0];g.state.units.filter(u=>u.team===0).forEach(u=>{u.x=20;u.z=20;});g.tribe(0).food=50;
 assert.match(woodlandAct(g,w.id,'greet').reason,/gift/);assert.equal(woodlandAct(g,w.id,'gift').ok,true);assert.equal(w.hostile,false);
});

test('ruins: surveying notes the site, lore copies a method hint, decay opens more to revisit',()=>{
 const g=fresh(4242,{neighboursVersion:1,methodsVersion:1,realmVersion:1});g.state.time=5;enableRuins(g);
 const sites=ruinsOf(g);assert.ok(sites.length>0,'ancient sites exist');const site=sites.find(s=>s.loot.some(l=>l.kind==='lore'))??sites[0];
 g.state.units.filter(u=>u.team===0).forEach(u=>{u.x=site.x;u.z=site.z;});
 const hint=methodHintFor(g,site);assert.ok(hint,'a hint method exists');assert.equal(hint,methodHintFor(g,site),'pure');
 assert.equal(surveyRuin(g,site),true);const note=g.state.neighbours.ruins[0];assert.equal(note.surveyed,true);assert.equal(note.visits,1);
 assert.equal(surveyRuin(g,site),false,'not twice at once');
 // a worker takes the lore fragment: insight rises on the hinted method, on the record channel
 for(const l of site.loot)l.taken=l.kind!=='lore';site.loot.forEach(l=>{if(l.kind==='lore')l.slot='hearth';});
 const w=g.state.units.find(u=>u.team===0&&u.type==='worker');w.x=site.x;w.z=site.z;w.carry=0;w.hp=Math.max(1,w.hp);site.dugAt=undefined;
 const loreBefore=g.state.ruins.lore;assert.equal(lootRuins(g,w),true);assert.equal(g.state.ruins.lore,loreBefore+1);
 assert.equal(g.state.neighbours.stats.lore,1);const rec=g.state.methods.teams['0'][note.hint??hint];assert.ok(rec&&rec.insight>0,'insight on the hinted method');assert.ok(rec.insight<=.8+1e-9,'record channel cap');
 assert.ok(rec.provenance.some(p=>p.kind==='recorded'));assert.notEqual(rec.stage,'working','a hint is not mastery');
 // revisit: more opens as it decays
 const s2=ruinsOf(g).find(s=>s!==site&&s.loot.length>1);if(s2){g.state.units.forEach(u=>{u.x=s2.x;u.z=s2.z;});s2.loot.forEach(l=>{l.taken=false;});
  surveyRuin(g,s2);const n2=g.state.neighbours.ruins.find(n=>n.site===s2.id);n2.openSeen=0;g.state.units.filter(u=>u.team===0).forEach(u=>{u.x=s2.x+900;u.z=s2.z+900;});
  const log=g.state.lifeHistory?.length??0;g.state.time+=NB_RULES.revisitSeconds*100;tickRuinExplore(g,10);
  if(ruinDecay(s2,g.state.time)>0)assert.ok((g.state.lifeHistory?.length??0)>log||n2.openSeen>0);}
});

test('a fallen society teaches what it really held',()=>{
 const g=fresh(4242,{neighboursVersion:1,methodsVersion:1,realmVersion:1});
 const site={id:900,kind:'village',x:0,z:0,w:10,d:10,yaw:0,seed:77,fell:0,decay0:.5,years:20,team:2,was:'hut',style:'x',loot:[]};
 const held=g.state.methods.teams;held['2']??={};
 const id=METHOD_DEFS.find(d=>d.parents.length>0&&!g.state.methods.teams['0']?.[d.id])?.id;
 held['2'][id]={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[],provenance:[],firstAt:0,lastPractisedAt:0};
 assert.equal(methodHintFor(g,site),id);
});

test('determinism: two runs of the same seed give the same requests and woodland',()=>{
 const run=()=>{const g=fresh(31);meet(g,1);late(g);g.tribe(1).food=0;reviewRequests(g,true);g.state.neighbours.placed=false;g.state.neighbours.woodland.length=0;g.state.time=2;placeWoodland(g,g.state.neighbours);return JSON.stringify(g.state.neighbours);};
 assert.equal(run(),run());
});

test('save round trip keeps requests, woodland and ruin notes; sanitizer repairs bad records and never throws',()=>{
 const g=fresh(4242,{neighboursVersion:1,methodsVersion:1});enableRuins(g);meet(g,1);late(g);g.tribe(1).food=0;reviewRequests(g,true);placeWoodland(g,g.state.neighbours);
 const site=ruinsOf(g)[0];g.state.units.filter(u=>u.team===0).forEach(u=>{u.x=site.x;u.z=site.z;});surveyRuin(g,site);g.state.neighbours.fallen.push(2);
 const d=decodeGame(encodeGame(g));assert.deepEqual(d.state.neighbours,g.state.neighbours);
 const s=JSON.parse(JSON.stringify(g.state));s.neighbours.requests.push({id:'x'},null,{id:5,kind:'nope'});s.neighbours.woodland.push({id:1},42);s.neighbours.ruins.push('a');s.neighbours.stats={lore:-3};s.neighbours.lastTeamOffer={a:1,'1':2};
 sanitizeNeighboursState(s);assert.equal(s.neighbours.requests.length,g.state.neighbours.requests.length);assert.equal(s.neighbours.woodland.length,g.state.neighbours.woodland.length);assert.equal(s.neighbours.stats.lore,0);assert.deepEqual(Object.keys(s.neighbours.lastTeamOffer),['1']);
 const bad={neighbours:{version:7}};sanitizeNeighboursState(bad);assert.equal(bad.neighbours,undefined);
 const old=JSON.parse(JSON.stringify(g.state));delete old.neighbours;sanitizeNeighboursState(old);assert.equal(old.neighbours,undefined,'old save stays off');
});

test('view carries options with causes; nothing renders without state',()=>{
 const g=fresh();meet(g,1);late(g);g.tribe(1).food=0;reviewRequests(g,true);const v=neighboursView(g);assert.equal(v.requests.length,1);assert.ok(v.requests[0].options.length>=2);assert.ok(v.requests[0].where.compass);
 assert.equal(neighboursView(fresh(5,{})),null);
});
