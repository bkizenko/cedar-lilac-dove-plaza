import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CampaignHistory} from '../src/ui/CampaignHistory.tsx';
import {recordCampaign,validCampaign,stride,slices,limit} from '../src/game/campaignHistory.ts';
import {markFatal} from '../src/game/losses.ts';
import {reportDeaths} from '../src/game/deathCause.ts';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

function fixture(){
 const t={id:0,alive:true,age:0,food:100,foodLots:{grain:60},wood:8,stone:9,copper:3,iron:2,items:{rawMeat:10},survival:{waterLiters:25}};
 const state={yearLength:600,tribes:[t],time:0,raidWave:0,buildings:[],survivalVersion:1,units:[{hp:100,team:0,type:'worker'}]};
 return {state,tribe:()=>t};
}
test('180 Rapid years, full graphs, labelled losses, bounded archive and no invented older samples',()=>{
 const g=fixture(),s=g.state;
 for(let i=0;i<180*slices;i++){
  s.time=i*25+1;
  if(i===34*slices+1){s.raidWave++;s.units[0].shelterId=3;s.tribes[0].food=60;}
  if(i===34*slices+2){s.units[0].hp=0;markFatal(s.units[0],'hunger');}
  recordCampaign(g);reportDeaths(g);
 }
 assert.ok(validCampaign(s.campaignHistory));
 const r=s.campaignHistory[34];
 assert.equal(r.data.length,stride*slices);assert.equal(r.data[2],40);assert.equal(r.data[3],70);
 assert.equal(r.data[stride+2],0);assert.equal(r.data[stride+9],1);assert.equal(r.deaths.hunger,1);
 assert.match(r.events.join(' '),/Raid 1.*0 in emergency shelter · 1 resting/);
 assert.deepEqual(r.shelterBreakdown[1],[0,0,0,1]);
 const html=renderToStaticMarkup(createElement(CampaignHistory,{state:s}));
 assert.match(html,/Years 1–180/);assert.match(html,/Year 35 · −1 residents/);assert.equal(html.match(/<svg/g).length,2);
 for(let y=180;y<=limit;y++){s.time=y*600;recordCampaign(g);}
 assert.equal(s.campaignHistory.length,limit);assert.equal(s.campaignHistory[0].year,2);
 delete s.campaignHistory;recordCampaign(g);assert.equal(s.campaignHistory.length,1);
 assert.equal(s.campaignHistory[0].year,limit+1);
});
test('live simulation captures final losses, records survive save and reload, malformed charts cannot break a save',()=>{
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea',yearLength:600});g.enterIsland();
 g.state.paused=false;g.step(1/30);
 assert.equal(g.state.campaignHistory.length,1);
 const encoded=encodeGame(g);
 const copy=decodeGame(encoded);
 assert.deepEqual(copy.state.campaignHistory,g.state.campaignHistory);
 const malformed=structuredClone(encoded);malformed.state.campaignHistory=[{}];
 assert.equal(decodeGame(malformed).state.campaignHistory,undefined);
 for(const u of g.state.units)if(u.team===0&&u.type!=='leader'){u.hp=0;markFatal(u,'hunger');}
 g.step(1/30);
 assert.equal(g.state.ended,'lose');
 const last=g.state.campaignHistory.at(-1);
 assert.equal(last.data.at(1-stride),0);assert.ok(last.deaths.hunger>0);assert.ok(validCampaign(g.state.campaignHistory));
 assert.match(renderToStaticMarkup(createElement(CampaignHistory,{state:g.state})),/Starvation/);
});

test('history separates emergency shelter from weather, sleep and older totals',()=>{
 const g=fixture(),s=g.state;
 s.units=[{maturesAt:50,emergency:{}},{hp:30,emergency:{}},{emergency:{}},{}].map(u=>({team:0,type:'worker',shelterId:3,maxHp:100,hp:100,...u}));
 recordCampaign(g);
 const r=s.campaignHistory[0];
 assert.deepEqual(r.shelterBreakdown,[[1,1,1,1]]);
 assert.match(renderToStaticMarkup(createElement(CampaignHistory,{state:s})),/Rest or weather cover/);
 assert.ok(validCampaign([r]));
 delete r.shelterBreakdown;
 assert.ok(validCampaign([r]));
 s.time=30;recordCampaign(g);
 assert.equal(r.shelterBreakdown[0],null);assert.ok(validCampaign([r]));
});

test('History separates orders from returning food and reports only contacted rivals during play',()=>{
 const g=fixture(),s=g.state;
 s.tribes.push({id:1,name:'North',age:1,alive:true},{id:2,name:'Unseen',age:2,alive:true});
 s.contacts=[1];s.units=[
  {team:0,hp:5,job:'food',order:'gather'},
  {team:0,hp:5,job:'food',order:'return',carry:2,carryType:'food'},
  {team:0,hp:5,job:'food',order:'gather',emergency:{}},
  {team:0,hp:5,order:'idle'},{team:1,hp:2},{team:1,hp:0},{team:2,hp:2}];
 s.livestock=[{hp:1,team:0},{hp:0,team:0}];
 recordCampaign(g);
 const r=s.campaignHistory[0];
 assert.deepEqual(r.work[0],[3,1,1,1,1,1]);assert.equal(validCampaign([r]),true);
 assert.deepEqual(r.rivals,[{id:1,name:'North',age:1,people:1}]);
 const html=renderToStaticMarkup(createElement(CampaignHistory,{state:s}));
 assert.match(html,/North/);assert.doesNotMatch(html,/Unseen/);
 r.work[0][0]=-1;assert.equal(validCampaign([r]),false);
});
