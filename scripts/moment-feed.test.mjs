import test from 'node:test';
import assert from 'node:assert/strict';
import {readMoments,startFeed,updateFeed,NEWS_TIMING} from '../src/ui/hearth/momentFeed.ts';

const report=(id,at,severity,cause,expiresAt)=>({
 id,at,severity,cause,expiresAt,text:'Word from the harbor',jump:{x:17,z:-4},
});
const village=(time,reports=[])=>({state:{time,seed:7,realm:{reports}}});
const moment=(id,kind,expires)=>({id,kind,expires,at:1,title:id,body:id});
const ids=queue=>queue.map(r=>r.id);

test('the chronicle links observed sites, player deeds and live decisions without mutating a save',()=>{
 const g=village(40,[
  report(5,39,'decision','settlements-party:land',48),
  report(6,38,'notice','settlements:autonomous'),
  report(7,37,'alarm','siege'),
  report(8,36,'decision','broken-order'),
  report(9,35,'decision','settlements:breakaway',40),
  report(10,34,'notice','harvest'),
 ]);
 g.state.explorationFinds=[{id:'find-7-stones-5',site:5,kind:'stones',time:33,x:20,z:-8,scout:'Mira',title:'Standing stones',text:'Find a route.'}];
 g.state.achievements={teams:{0:{FIRST_POT:31,FIRST_BREAD:32,MET_STRANGERS:30,FIRST_GRAIN:29,LAST_OF_ITS_KIND:28,UNKNOWN:27},1:{FIRST_FIRE:30}}};
 const before=structuredClone(g);
 const rows=readMoments(g);
 assert.deepEqual(g,before);
 assert.deepEqual(ids(rows),['report-5','report-6','report-7','find-7-stones-5','deed-FIRST_BREAD','deed-FIRST_POT','deed-FIRST_GRAIN']);
 assert.deepEqual(rows.map(m=>m.kind),['urgent','urgent','urgent','discovery','ordinary','major','ordinary']);
 assert.deepEqual(rows.slice(0,3).map(m=>m.panel),['halls','halls','realm']);
 assert.deepEqual(rows[0].point,{x:17,z:-4});
 assert.equal(rows[3].find.id,'find-7-stones-5');
 assert.equal(rows[3].point.x,20);
 assert.equal(rows[5].craft,true);
 assert.deepEqual(readMoments({state:{seed:8,time:0}}),[]);
});

test('routine discoveries, including inaccessible sites, and ordinary deeds stay available only in the journal',()=>{
 const g=village(100);
 g.state.explorationFinds=[{id:'find-7-iron-8',site:8,kind:'iron',time:20,x:20,z:-8,scout:'Mira',title:'Dark iron seam',text:'Find a route.'}];
 g.state.achievements={teams:{0:{FIRST_SMOKE:22,/* fire became a day to remember: Boris, 28 Dec */FIRST_BREAD:30,FIRST_FIELD:44}}};
 const rows=readMoments(g);
 assert.equal(rows.length,4);assert.deepEqual(readMoments(g,false),[]);
 assert.deepEqual(updateFeed(startFeed([],0),rows,100,1).queue,[]);
});

test('an urgent deadline preempts a milestone and simultaneous reports do not become a backlog',()=>{
 const a=moment('age','major'),b=moment('soon','urgent',10);
 let f=updateFeed(startFeed([],0),[a],1,0);
 assert.deepEqual(ids(f.queue),['age']);
 const rows=[a,moment('alarm','urgent'),moment('later','urgent',60),b,moment('grain','discovery')];
 f=updateFeed(f,rows,2,.5);
 assert.deepEqual(ids(f.queue),['soon']);
 assert.equal(f.seen.size,rows.length);
 assert.equal(f.remaining,NEWS_TIMING.urgent);
 b.body='Revised';b.expires=12;
 f=updateFeed(f,rows,3,1);
 assert.equal(f.queue[0].body,'Revised');
 assert.equal(f.remaining,NEWS_TIMING.urgent-1);
 assert.deepEqual(updateFeed(f,rows,12,1).queue,[]);
});

test('milestones use visible wall time, never sim speed, and missed ones do not replay',()=>{
 const rows=Array.from({length:8},(_,i)=>moment('age'+i,'major'));
 let f=updateFeed(startFeed([],0),rows,1,.5);
 assert.equal(f.queue.length,1);
 f=updateFeed(f,[...rows,moment('new','major')],5000,.5);
 assert.equal(f.remaining,NEWS_TIMING.milestone-.5);
 f=updateFeed(f,rows,10000,NEWS_TIMING.milestone);
 assert.deepEqual(f.queue,[]);
 rows.push(moment('pot','major'));
 f=updateFeed(f,rows,15000,1);
 assert.deepEqual(f.queue,[]);
 f=updateFeed(f,rows,15001,NEWS_TIMING.cooldown);
 assert.deepEqual(f.queue,[]);
 rows.push(moment('wonder','major'));
 f=updateFeed(f,rows,15002,.5);
 assert.deepEqual(ids(f.queue),['wonder']);
});

test('closed panels consume background milestones, but live decisions wait for a visible slot',()=>{
 const a=moment('age','major'),b=moment('warning','urgent',100);
 let f=updateFeed(startFeed([],0),[a],1,.5,false,false);
 assert.deepEqual(f.queue,[]);
 f=updateFeed(f,[a],2,.5);
 assert.deepEqual(f.queue,[]);
 f=updateFeed(f,[a,b],3,.5,false,false);
 f=updateFeed(f,[a,b],40,30,false,false);
 assert.deepEqual(ids(f.queue),['warning']);
 assert.equal(f.remaining,NEWS_TIMING.urgent);
 f=updateFeed(f,[a,b],50,.5,true);
 assert.equal(f.remaining,NEWS_TIMING.urgent);
 assert.deepEqual(updateFeed(f,[a,b],100,.5,true).queue,[]);
});

test('loading, reloading, rewinding and expired reports do not reannounce history',()=>{
 const old=moment('first','major'),recent=moment('recent','major');
 const loaded=startFeed([old],100);
 assert.deepEqual(updateFeed(loaded,[old],101,1).queue,[]);
 const active=updateFeed(loaded,[recent,old],102,1);
 assert.deepEqual(ids(active.queue),['recent']);
 assert.deepEqual(startFeed([recent,old],105).queue,[]);
 const reset=updateFeed(active,[old],50,1);
 assert.deepEqual(reset.queue,[]);
 assert.equal(reset.remaining,0);
 assert.deepEqual([...reset.seen],['first']);
 assert.deepEqual(ids(updateFeed(reset,[recent,old],51,1).queue),['recent']);
});

test('the trade route offer displays recurring costs, speed bonus and both choices away from the priority stack',async()=>{
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);
 const {createElement:h}=require('react'),{renderToStaticMarkup:render}=require('react-dom/server');
 const {RouteInvitation}=await import('../src/ui/hearth/RouteInvitation.tsx');
 const {readFile}=await import('node:fs/promises');
 const engine={game:{state:{agePicks:[]}}};
 const offer={rival:'Agaum',give:'food',giveAmt:28,get:'wood',getAmt:16,interval:42};
 const html=()=>render(h(RouteInvitation,{offer,engine}));
 assert.match(html(),/Agaum/);assert.match(html(),/28 food/);assert.match(html(),/16 logs/);
 assert.match(html(),/42 game seconds/);assert.match(html(),/Accept route/);assert.match(html(),/Decline/);
 assert.equal(render(h(RouteInvitation,{offer:null,engine})),'');
 engine.game.state.agePicks=['army','army','econ'];offer.interval=30;
 assert.match(html(),/21.6 game seconds/);
 const read=path=>readFile(new URL('../src/'+path,import.meta.url),'utf8');
 assert.doesNotMatch(await read('ui/hearth/glance.tsx'),/routeOffer/);
 assert.match(await read('ui/hearth/screens.tsx'),/tab==='trade'.*<RouteInvitation offer=\{hud.routeOffer\}/);
 assert.match(await read('ui/Hud.tsx'),/hud.routeOffer && !hud.pendingAge/);
 const sim=await read('game/sim.ts');
 assert.doesNotMatch(sim.slice(sim.indexOf('  tickRoutes(dt:'),sim.indexOf('  acceptRoute()')),/onSfx/);
});
