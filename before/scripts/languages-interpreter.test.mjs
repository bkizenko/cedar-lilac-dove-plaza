// L2: an interpreter in range raises understanding; out of range, dead or captive does not; a chain equals the product of its links.
import test from 'node:test';import assert from 'node:assert/strict';
import {understanding,addSpeaker,TALK_METERS,NATIVE_SKILL,chainValue,chainPartners,hireChainInterpreter,clearChains,unaidedUnderstanding,mutualBase,CHAIN_RULES} from '../src/game/languages/index.ts';
import {CONTACT_RULES} from '../src/game/encounters.ts';
import {world,meeting,setUnderstanding} from './languages-fixture.mjs';

test('talk range matches the contact rules',()=>assert.equal(TALK_METERS,CONTACT_RULES.talkMeters));
test('a speaker within talking range interprets; out of range, dead or captive does not',()=>{
 const g=world();const {player}=meeting(g,1);const id=setUnderstanding(g,1,.1),at={x:player.x,z:player.z};
 assert.ok(Math.abs(understanding(g,1,at).value-.1)<1e-9);
 const ishan=g.spawnUnit('worker',5,0,0);addSpeaker(g.state.languages,g,ishan.id,id,NATIVE_SKILL);
 const u=understanding(g,1,at);assert.ok(Math.abs(u.value-NATIVE_SKILL)<1e-9);assert.equal(u.interpreter.unitId,ishan.id);assert.equal(u.tier,'fluent');assert.ok(Math.abs(u.unaided-.1)<1e-9);
 assert.ok(Math.abs(understanding(g,1).value-.1)<1e-9,'no meeting point, no interpreter');
 ishan.x=TALK_METERS+1;assert.ok(Math.abs(understanding(g,1,at).value-.1)<1e-9);ishan.x=5;
 ishan.prisoner={captorTeam:1,originTeam:0,phase:'held'};assert.ok(Math.abs(understanding(g,1,at).value-.1)<1e-9);delete ishan.prisoner;
 ishan.hp=0;assert.ok(Math.abs(understanding(g,1,at).value-.1)<1e-9);
 assert.equal(g.state.languages.speakers.length,1,'reads never prune');
});
test('a chain through a partner equals the product of the two links, costs real goods and needs the partner present',()=>{
 const g=world();const {player}=meeting(g,1);setUnderstanding(g,1,0);const at={x:player.x,z:player.z};
 const partner=g.state.tribes.find(t=>t.id!==0&&t.id!==1&&t.id!==3&&t.alive).id;
 const L=g.state.languages,pid=L.byTeam[String(partner)];L.known[String(pid)]=.6;
 const expect=unaidedUnderstanding(g,partner)*mutualBase(g,partner,1);assert.ok(Math.abs(chainValue(g,1,partner)-expect)<1e-12);
 assert.equal(chainPartners(g,1,at).length,0,'nobody of theirs is at the meeting');
 assert.equal(hireChainInterpreter(g,1,partner,at).accepted,false);
 // give the partner the target's tongue nearly so the chain is worth paying for
 const tgt=L.langs.find(l=>l.id===L.byTeam['1']),p=L.langs.find(l=>l.id===pid);p.stock=tgt.stock;p.feats=tgt.feats.slice();
 const helper=g.spawnUnit('worker',3,1,partner);g.tribe(0).wood=50;const pw=g.tribe(partner).wood;
 const opts=chainPartners(g,1,at);assert.equal(opts[0].partner,partner);assert.equal(opts[0].issue,null);
 const v=chainValue(g,1,partner);assert.ok(Math.abs(v-unaidedUnderstanding(g,partner)*1)<1e-12);
 const r=hireChainInterpreter(g,1,partner,at);assert.equal(r.accepted,true,r.reason);
 assert.equal(g.tribe(0).wood,50-CHAIN_RULES.price.wood);assert.equal(g.tribe(partner).wood,pw+CHAIN_RULES.price.wood);
 const u=understanding(g,1,at);assert.ok(Math.abs(u.value-v)<1e-12);assert.equal(u.interpreter.via,'chain');
 // the partner's tongue now equals the target's, so the player's familiarity with it also helps unaided (cousin term)
 const own=understanding(g,1).unaided;assert.ok(own<v);
 helper.x=100;assert.ok(Math.abs(understanding(g,1,at).value-own)<1e-12,'partner left the meeting');helper.x=3;
 g.state.time+=CHAIN_RULES.seconds+1;assert.ok(Math.abs(understanding(g,1,at).value-own)<1e-12,'the hire lasts one meeting');clearChains(g);
});
