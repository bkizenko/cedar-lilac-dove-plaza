// S3: a hall speciality changes work seconds only: inputs and outputs of the work are unchanged, and goods are conserved.
import test from 'node:test';import assert from 'node:assert/strict';
import {specialityMul,setHallSpeciality,specialityFamily,suggestSpeciality,SPECIALITY_RULES} from '../src/game/settlements/speciality.ts';
import {unitSkillSpeed} from '../src/game/skillRuntime.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

test('family lookup and setting one speciality per hall (never the capital)',()=>{
 const{g,cap,far,rec}=realmFixture();
 assert.equal(specialityFamily('smithing'),'metal');assert.equal(specialityFamily('stone'),'stone');assert.equal(specialityFamily('x'),undefined);
 assert.equal(setHallSpeciality(g,cap.id,'timber').ok,false);
 assert.equal(setHallSpeciality(g,far.id,'woodcutting').ok,true);assert.equal(rec().speciality,'timber');
 assert.equal(setHallSpeciality(g,far.id,'bogus').ok,false);
 g.state.copper.push({kind:'copper',x:270,z:20,amount:50,id:g.id()});assert.equal(suggestSpeciality(g,far),'metal');
});

test('the multiplier applies within the hall reach and only to its family',()=>{
 const{g,far,farPeople,capPeople}=realmFixture();setHallSpeciality(g,far.id,'timber');
 const u=farPeople[0],w=capPeople[0];
 assert.equal(specialityMul(g,u,'woodcutting'),SPECIALITY_RULES.timeMultiplier);assert.equal(specialityMul(g,u,'mining'),1);assert.equal(specialityMul(g,w,'woodcutting'),1,'outside the reach');
 const base=unitSkillSpeed(g,w,'woodcutting');w.x=u.x;w.z=u.z;g.state.time+=2;
 assert.ok(Math.abs(unitSkillSpeed(g,w,'woodcutting')-base*SPECIALITY_RULES.timeMultiplier)<1e-9,'a pure time multiplier on the person\'s skill speed');
 delete g.state.settlements;assert.equal(specialityMul(g,u,'woodcutting'),1,'inert without settlements');
});

function chop(withSpeciality){
 const{g,far,farPeople}=realmFixture();if(withSpeciality)setHallSpeciality(g,far.id,'timber');
 const tree={kind:'wood',x:270,z:16,amount:200,id:g.id()};g.state.trees.push(tree);
 const u=farPeople[0];for(const v of farPeople.slice(1))v.hp=0;
 u.x=268;u.z=16;u.order='gather';u.node=tree;u.job='wood';u.carry=0;u.carryType=null;
 const wood0=g.tribe(0).wood;let t=0;while(t<20){g.step(.1);t+=.1;}
 return{taken:200-tree.amount,carried:u.carry,stored:g.tribe(0).wood-wood0};
}
test('gathering with a speciality goes faster but every log taken from the tree is a log carried or stored',()=>{
 const a=chop(false),b=chop(true);
 for(const r of[a,b])assert.ok(Math.abs(r.taken-(r.carried+r.stored))<1e-6,`conserved: ${JSON.stringify(r)}`);
 assert.ok(b.taken>=a.taken,`no slower with the speciality (${a.taken} vs ${b.taken})`);
});
