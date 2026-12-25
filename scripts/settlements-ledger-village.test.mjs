// S2: a hall held as a ledger village gets the same Allegiance as the same hall fully simulated, within a stated tolerance (2 points).
import test from 'node:test';import assert from 'node:assert/strict';
import {ledgerHallView} from '../src/game/settlements/runtime.ts';
import {realmOf,viewTown} from '../src/game/settlements/bonds.ts';
import {evaluateHall} from '../src/game/settlements/terms.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

export const LEDGER_TOLERANCE=2;
function ledgerOf(g,hall){
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&u.homeHall===hall.id);
 const armed=people.filter(u=>u.militia||!['worker','leader'].includes(u.type)).length,foreign=people.filter(u=>u.originTeam!==undefined&&u.originTeam!==0||u.enslavedFrom!==undefined).length;
 return{v:1,hallId:hall.id,team:0,since:g.state.time,transferSeq:1,people:{bands:[people.length],roles:{armed,foreign}},named:people.slice(0,2).map(u=>u.id),skills:{},holders:{},
  stock:{res:{food:0,wood:0,stone:0,copper:0,iron:0},items:{},food:{}},rates:{recipe:{},gather:{food:0,wood:0,stone:0,copper:0,iron:0},eaten:0,efficiency:1},sight:[]};
}
for(const [label,opts] of [['plain',{}],['strained',{capResidents:2,farResidents:12,levy:3}],['kin and guards',{farResidents:7}]])
 test(`ledger village matches the simulated hall: ${label}`,()=>{
  const{g,far,cap,rec,farPeople}=realmFixture(opts);
  if(label==='kin and guards'){rec().kinSeat=farPeople[0].id;farPeople[1].militia=true;farPeople[1].x=far.x+3;farPeople[1].z=far.z+3;}
  const ctx=realmOf(g,0,cap),live=evaluateHall(viewTown(g,far,cap),ctx),led=evaluateHall(ledgerHallView(viewTown(g,far,cap),ledgerOf(g,far)),ctx);
  assert.ok(Math.abs(live.allegiance-led.allegiance)<=LEDGER_TOLERANCE,`${live.allegiance} vs ${led.allegiance}`);
 });
