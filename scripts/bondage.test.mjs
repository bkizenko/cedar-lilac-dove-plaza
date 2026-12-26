import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';
import {bound,forbid,forbidden,putToWork,rising,rise,BONDAGE} from '../src/game/eras/society/bondage.ts';
import {eraCards,eraChoice,reviewEras} from '../src/game/eras/shared/core.ts';
import {tickCaptivity} from '../src/game/captivity.ts';import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
const setup=(master,from,n=6)=>{const f=town(master,3,14),o=f.other(from,f.hall.x+150,f.hall.z,6,3);const l=f.people.slice(-n);for(const u of l)u.prisoner={originTeam:from,captorTeam:master,phase:'custody',food:0,waterLiters:0,unguardedSeconds:0};return{...f,o,l};};
for(const [m,from] of [[0,1],[1,0],[1,2]])test(`people ${m}: prisoners of ${from} put to work, run away, and are freed by law`,()=>{
 const {g,l}=setup(m,from);assert.equal(putToWork(g,m),6);assert.equal(bound(g,m).length,6);assert.ok(l.every(u=>!u.prisoner&&u.captivityUnrest===30));validateGameSave(gameSnapshot(g));
 l[0].captivityUnrest=100;tickCaptivity(g,1);assert.equal(l[0].team,from,'ran home');assert.equal(l[0].enslavedFrom,undefined);
 assert.equal(forbid(g,m),5);assert.equal(bound(g,m).length,0);assert.ok(forbidden(g,m));assert.ok(l.slice(1).every(u=>u.team===m&&!u.captivityUnrest));
 l[2].prisoner={originTeam:from,captorTeam:m,phase:'custody',food:0,waterLiters:0,unguardedSeconds:0};assert.equal(putToWork(g,m),0,'the law holds');delete l[2].prisoner;validateGameSave(gameSnapshot(g));
});
test('enough of them, angry and hardly guarded, rise in arms; guards or fewer people prevent it',()=>{
 const {g,l,people}=setup(0,1);putToWork(g,0);assert.equal(rising(g,0).length,0,'not angry yet');for(const u of l){u.captivityUnrest=70;u.x=l[0].x;u.z=l[0].z;}
 const near=people.slice(0,3);for(const u of near){u.militia=true;u.type='spearman';u.x=l[0].x+2;u.z=l[0].z;}assert.equal(rising(g,0).length,0,'three guards hold six');for(const u of near.slice(1)){u.militia=false;u.type='worker';}
 const band=rising(g,0);assert.equal(band.length,6);rise(g,0,band);assert.ok(band.every(u=>u.team===3&&u.militia&&u.enslavedFrom===undefined));validateGameSave(gameSnapshot(g));
 for(let i=0;i<60;i++){g.state.paused=false;g.step(.05);}assert.deepEqual(g.simulationErrors,[]);
});
test('the hall card offers it, and the law',()=>{const {g,hall}=setup(0,1);const c=eraCards(g,hall).find(c=>c.title==='Bondage');assert.ok(c,'card');assert.ok(c.choices.some(x=>x.id==='bondage:work'));assert.ok(eraChoice(g,0,hall.id,'bondage:work').accepted);const r=eraChoice(g,0,hall.id,'bondage:forbid');assert.match(r.reason,/6 people are free/);assert.ok(eraCards(g,hall).find(c=>c.title==='Bondage').choices.find(x=>x.id==='bondage:forbid').on);});
test('a rival under a merciful ruler of a late age ends it by itself',()=>{const {g}=setup(1,2);putToWork(g,1);g.tribe(1).age=9;for(let i=0;i<600&&!forbidden(g,1);i++){g.state.time+=20;reviewEras(g,1,20);}assert.ok(forbidden(g,1));assert.equal(bound(g,1).length,0);});
