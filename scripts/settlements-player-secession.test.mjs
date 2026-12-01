// S2: a player hall that leaves becomes a society; people, goods and buildings are conserved; its stance matches how it parted.
import test from 'node:test';import assert from 'node:assert/strict';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {notifySocietyEvent} from '../src/game/extensions.ts';
import {secedeHall} from '../src/game/settlements/secession.ts';
import {societyRelation} from '../src/game/societyRelations.ts';
import {realmFixture,totals} from './settlements-runtime-fixture.mjs';

const near=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,`${msg}: ${a} vs ${b}`);
function part(how,request={}){
 const f=realmFixture({request}),{g,far,hut,farPeople}=f,n=g.state.tribes.length;
 const before=totals(g,[0]),units=g.state.units.length,blds=g.state.buildings.length;
 const r=secedeHall(g,far.id,how);assert.equal(r.ok,true,r.reason);assert.equal(r.team,n);
 const after=totals(g,[0,n]);for(const k of['food','wood','stone'])near(after[k],before[k],k+' conserved');
 assert.equal(g.state.units.length,units);assert.equal(g.state.buildings.length,blds);
 const b=id=>g.state.buildings.find(x=>x.id===id);assert.equal(b(far.id).team,n);assert.equal(b(hut.id).team,n);
 for(const u of farPeople)assert.equal(g.state.units.find(x=>x.id===u.id).team,n);
 assert.ok(!g.state.settlements.halls.some(h=>h.hall===far.id));
 assert.deepEqual(g.state.settlements.departed.at(-1),{hall:far.id,team:n,how,at:g.state.time});
 const saved=encodeGame(g);validateGameSave(saved);const back=decodeGame(saved);assert.equal(back.tribe(n).name,g.tribe(n).name);assert.deepEqual(back.state.settlements.departed,g.state.settlements.departed);
 return{...f,n};
}
test('recognised: a friendly society with a truce and high trust',()=>{
 const{g,n}=part('recognised'),t=g.tribe(n);
 assert.equal(t.hostile,false);assert.ok(t.compactUntil>g.state.time,'truce');assert.ok(societyRelation(g,n,0).trust>=.5,'trust high');
});
test('expired: it leaves wary (grievance, tension), not hostile',()=>{
 const{g,n}=part('expired'),t=g.tribe(n);
 assert.equal(t.hostile,false);assert.ok(t.tension>=.3);assert.ok(societyRelation(g,n,0).grievance>=.3);
});
test('coercion failed: it leaves hostile',()=>{
 const{g,n}=part('coerceFailed');assert.equal(g.tribe(n).hostile,true);assert.equal(societyRelation(g,n,0).hostile,true);
});
test('with languages on, the new society speaks a daughter of the player tongue, equal at the split',()=>{
 const{g,n}=part('recognised',{languagesVersion:1}),L=g.state.languages;
 const mine=L.langs.find(l=>l.id===L.byTeam['0']),theirs=L.langs.find(l=>l.id===L.byTeam[String(n)]);
 assert.ok(theirs&&mine);assert.equal(theirs.parent,mine.id);assert.deepEqual(theirs.feats,mine.feats);assert.equal(theirs.splitAt,g.state.time);
});
test('the capital never leaves; refusal changes nothing',()=>{
 const{g,cap}=realmFixture(),before=JSON.stringify(g.state);
 assert.equal(secedeHall(g,cap.id,'recognised').ok,false);assert.equal(JSON.stringify(g.state),before);
});
test('hallFounded: a finished player hall gets a record; with no capital it becomes the capital',()=>{
 const{g,cap}=realmFixture(),h=g.makeBld('townhall',0,200,0);g.state.buildings.push(h);
 notifySocietyEvent(g,{kind:'hallFounded',team:0,hallId:h.id,via:'built'});
 const rec=g.state.settlements.halls.find(r=>r.hall===h.id);assert.ok(rec);assert.equal(rec.charter,'colony');assert.ok(rec.routeMetres>0);
 cap.hp=0;const h2=g.makeBld('townhall',0,-200,0);g.state.buildings.push(h2);
 notifySocietyEvent(g,{kind:'hallFounded',team:0,hallId:h2.id,via:'built'});assert.equal(g.state.settlements.capital,h2.id);
 notifySocietyEvent(g,{kind:'hallFounded',team:1,hallId:h2.id,via:'built'});assert.equal(g.state.settlements.halls.filter(r=>r.hall===h2.id).length,0,'rival halls ignored');
});
