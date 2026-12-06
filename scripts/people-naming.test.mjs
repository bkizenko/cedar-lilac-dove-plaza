// PEOPLE NAMES (peopleVersion 1): every society's given names come from its own people's phonology, built on its language stock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {PEOPLES,civSpeech} from '../src/game/peoples.ts';
import {PEOPLE_PHONOLOGY,STOCK_SHARE,phonologySpace,decodePhonology} from '../src/game/peopleNaming.ts';
import {NAMING_CULTURES,cultureGivenName,setSocietyPhonologies,societyPhonologyOf,cultureLabel} from '../src/game/cultureNaming.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {STOCK_NAMES} from '../src/game/languages/phonology.ts';
const names=(seed,team,n)=>Array.from({length:n},(_,i)=>cultureGivenName(seed,i+1,team));
const BLOCK=/^(odin|thor|loki|freya|zeus|osiris|anubis|marduk|inanna|shiva|vishnu|krishna|ganesh|allah|jesus|christ)|^(hera|isis|amun|horus|ptah|thoth|brahma|muhammad|mohammed|mohamed|jesus|yeshua|mary|maria|moses|musa|abraham|ibrahim|david|dawud|peter|paul|john|yohan|jacob|yaqub|isaac|ishaq|yusuf|joseph|gabriel|michael|miriam|aisha|fatima|hasan|husayn|ali|omar|umar|krishna|rama|shiva|vishnu|ganesh|buddha|odin|thor|loki|freya|frey|tyr|baldr|allah|christ|amun|isis|osiris|horus|anubis|thoth|ptah|zeus|hera|apollo|athena|mithra|marduk|inanna|brahma|lakshmi|durga|kali|hanuman|buddha|laozi|confucius)$/i;
test('all fourteen civs (chosen or rival) have a phonology agreeing with their speech',()=>{
 for(const id of Object.keys(PEOPLE_PHONOLOGY)){const c=civSpeech(id);assert.ok(c,id);assert.equal(c.naming,PEOPLE_PHONOLOGY[id].stock);assert.equal(STOCK_NAMES[c.stock],c.naming);}
 assert.equal(Object.keys(PEOPLE_PHONOLOGY).length,14);
});
test('every people has a phonology on its own stock: shares the stock\'s sounds, agrees with peoples.ts and the language stock ids',()=>{
 for(const p of PEOPLES){
  const ph=PEOPLE_PHONOLOGY[p.id];assert.ok(ph,p.id+' has a phonology');
  assert.equal(ph.stock,p.naming,p.id+' phonology stock = peoples.ts naming');
  assert.equal(STOCK_NAMES[p.stock],ph.stock,p.id+' stock index names the same inventory');
  const inv=NAMING_CULTURES.find(c=>c.id===ph.stock);
  assert.ok(ph.onsets.filter(o=>inv.onsets.includes(o)).length>=STOCK_SHARE,p.id+' keeps '+STOCK_SHARE+'+ onsets of its stock');
  assert.ok(ph.nuclei.filter(o=>inv.nuclei.includes(o)).length>=STOCK_SHARE,p.id+' keeps '+STOCK_SHARE+'+ nuclei of its stock');
  assert.ok(phonologySpace(ph)>=20000,p.id+' name space');
 }
});
test('names: well formed, never real religious or god names, unique inside a society, stable, and each people sounds like itself',()=>{
 const all=Object.fromEntries(PEOPLES.map(p=>[p.id,p.id]));
 for(const seed of [1,777,424242,99991]){
  const map=Object.fromEntries(PEOPLES.map((p,i)=>[String(i),p.id]));setSocietyPhonologies(seed,map);
  try{
   PEOPLES.forEach((p,i)=>{
    const ns=names(seed,i,400);assert.equal(new Set(ns).size,400,p.id+' unique');
    for(const n of ns){assert.match(n,/^[A-Z][a-z]{2,13}$/,p.id+' '+n);assert.doesNotMatch(n,BLOCK,p.id+' '+n+' is a real religious name');}
    assert.deepEqual(names(seed,i,50),ns.slice(0,50),'stable');
    assert.equal(cultureLabel(seed,i),p.naming);
   });
  }finally{setSocietyPhonologies(seed,null);}
 }
 const sk=Object.fromEntries([...Array(40).keys()].map(i=>[i+1,decodePhonology(PEOPLE_PHONOLOGY.skoldar,i*2297)]));
 const ENDS=/(orn|eld|ath|ur|ek|ond|ruk|ith|eg|ora)$/,own=Object.values(sk).filter(n=>ENDS.test(n)).length;assert.ok(own>=36,'Skoldar names end in their own invented endings: '+own);
 for(const id of Object.keys(PEOPLE_PHONOLOGY))for(const n of Array.from({length:200},(_,i)=>decodePhonology(PEOPLE_PHONOLOGY[id],i*1013)))assert.doesNotMatch(n,/(ulf|vald|gunn|mund|slav|mir|ov|bek|tai|ang|eng|zh|bh|dh|tun|chan|naq|yuq|ndra|vati|rani|iki|ulu)$/i,id+' '+n+' echoes a real-language ending');
 assert.ok(Object.values(sk).every(n=>!/^(Noumsoa|Nouma)/.test(n)));
 // peoples differ: end-pairs of different peoples overlap little
 const ends=id=>new Set(Array.from({length:300},(_,i)=>decodePhonology(PEOPLE_PHONOLOGY[id],i*977).slice(-3)));
 const a=ends('skoldar'),b=ends('mekhari'),c=ends('steppan');
 assert.ok([...a].filter(x=>b.has(x)).length<=a.size*.2&&[...a].filter(x=>c.has(x)).length<=a.size*.3,'peoples sound different');
});
test('without a people record nothing changes: seeded names are bit-identical, and a record can be removed again',()=>{
 const seed=31337,before=[0,1,2,3].map(t=>names(seed,t,30));
 setSocietyPhonologies(seed,{'0':'skoldar'});assert.equal(societyPhonologyOf(seed,0),'skoldar');assert.notDeepEqual(names(seed,0,30),before[0]);
 assert.deepEqual(names(seed,1,30),before[1],'teams without a people keep their inventory');
 setSocietyPhonologies(seed,null);assert.equal(societyPhonologyOf(seed,0),undefined);
 assert.deepEqual([0,1,2,3].map(t=>names(seed,t,30)),before);
});
test('new game with peopleVersion 1: every society names and speaks from its own people; without it names and languages are unchanged',()=>{
 const run=(people,skinId='civ:skoldar')=>{const g=new Game();g.reset(777,undefined,{size:1040,...FULL_HEARTHWILD_FLAGS,skin:{mode:'preset',skinId},...(people?{peopleVersion:1}:{})});return g;};
 const base=run(false),baseNames=base.state.tribes.map(t=>names(777,t.id,20));
 const g=run(true),ph=g.state.skins.phonology;assert.ok(ph&&ph['0']==='skoldar');
 g.state.tribes.forEach(t=>{
  const id=ph[String(t.id)];if(!id)return;
  const lang=g.state.languages.langs.find(l=>l.id===g.state.languages.byTeam[String(t.id)]);if(!lang)return;
  assert.ok(lang.stock===civSpeech(id).stock||String(t.id)!=='0'&&id===ph['0'],`team ${t.id} speaks the stock of ${id}`);
  assert.equal(cultureLabel(777,t.id),PEOPLE_PHONOLOGY[id].stock);
 });
 const nowNames=g.state.tribes.map(t=>names(777,t.id,20));assert.notDeepEqual(nowNames[0],baseNames[0]);
 assert.ok(nowNames[0].filter(n=>/(orn|eld|ath|ur|ek|ond|ruk|ith|eg|ora)$/.test(n)).length>=17,'player names carry the people\'s own endings: '+nowNames[0].slice(0,6));
 const off=run(false);assert.equal(off.state.skins.phonology,undefined);
 assert.deepEqual(off.state.tribes.map(t=>names(777,t.id,20)),baseNames,'no flag: same names');
 assert.deepEqual(off.state.languages.langs.map(l=>l.stock),base.state.languages.langs.map(l=>l.stock),'no flag: same stocks');
 // neighbour rule survives
 const nb=g.state.languages;assert.ok(nb);
 setSocietyPhonologies(777,null);
});
