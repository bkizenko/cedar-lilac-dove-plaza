// SHP2 compatibility rule (claude/DESIGN-discovery-and-empire-abstraction.md 3.2 and 3.7): the three BOAT_CLASSES and the
// seven SHIP_DESIGNS written as plans of sections derive exactly today's numbers; boats without planId are untouched.
import test from 'node:test';import assert from 'node:assert/strict';
import {BOAT_CLASSES,boatClass} from '../src/game/boatClasses.ts';
import {SHIP_DESIGNS} from '../src/game/navalClasses.ts';
import {CARRIED_LOAD_RULES,vesselLoad} from '../src/game/carriedLoad.ts';
import * as S from '../src/game/ships/index.ts';

const BOAT_FIELDS=['length','beam','seats','maxHp','speed','wood','stone','cordage','seconds','wearPerMeter'];
const DESIGN_FIELDS=['role','baseHull','length','beam','armour','ram','boarding','missiles','hold','minimumCrew','workSeconds'];

test('every legacy hull class and design has exactly one legacy plan, and each plan is sound',()=>{
 const want=[...Object.keys(BOAT_CLASSES),...Object.keys(SHIP_DESIGNS)].map(id=>`legacy.${id}`).sort();
 assert.deepEqual(Object.keys(S.LEGACY_PLANS).sort(),want);
 for(const p of Object.values(S.LEGACY_PLANS)){
  assert.deepEqual(S.planProblems(p),[],p.id);
  for(const id of p.sections)assert.ok(S.sectionDef(id),`${p.id}: ${id}`);
  assert.equal(S.planTemplate(p.id),undefined,'legacy plans are reference data, not yard plans');
  assert.equal(S.planBoatProfile(p.id),undefined,'a legacy plan id on a boat does not change it');
 }
});

test('the three hull classes: seats, hit points, pace, wear, cost, work, envelope and carrying room reproduce exactly',()=>{
 for(const [kind,row] of Object.entries(BOAT_CLASSES)){
  const p=S.legacyProfile(`legacy.${kind}`);assert.ok(p,kind);
  for(const f of BOAT_FIELDS)assert.equal(p[f],row[f],`${kind}.${f}`);
  assert.equal(p.cargo,row.seats*CARRIED_LOAD_RULES.boatCargoUnitsPerSeat,`${kind} carrying room`);
  // The derived carrying room gives the same load fraction as the old per-seat rule.
  const old=vesselLoad({capacity:row.seats},[]),capacity=row.seats*CARRIED_LOAD_RULES.boatPassengerUnits+p.cargo;
  assert.equal(capacity,old.capacity,`${kind} vessel capacity`);
 }
});

test('the seven ship designs: fighting terms, hold, minimum crew, works, cost, work and envelope reproduce exactly',()=>{
 for(const [id,d] of Object.entries(SHIP_DESIGNS)){
  const x=S.legacyDesign(`legacy.${id}`);assert.ok(x,id);
  for(const f of DESIGN_FIELDS)assert.equal(x[f],d[f],`${id}.${f}`);
  assert.deepEqual(x.cost,d.cost,`${id}.cost`);
  assert.deepEqual([...x.requires].sort(),[...d.requires].sort(),`${id}.requires`);
  // The hull it sails on keeps its base class's seats, hit points and pace (designs ride on a base hull today).
  const h=S.deriveHull(S.LEGACY_PLANS[`legacy.${id}`].sections),base=BOAT_CLASSES[d.baseHull];
  assert.equal(h.seats,base.seats,`${id} seats`);assert.equal(h.hp,base.maxHp,`${id} hp`);assert.equal(h.speed,base.speed,`${id} speed`);
 }
});

test('boats without planId keep their class row; a yard plan id switches to the derived profile',()=>{
 for(const kind of ['scoutCanoe','freightPunt'])assert.equal(boatClass({hullClass:kind}),BOAT_CLASSES[kind]);
 assert.equal(boatClass({}),BOAT_CLASSES.riverboat);
 assert.equal(boatClass({hullClass:'freightPunt',planId:'notAPlan'}),BOAT_CLASSES.freightPunt);
 for(const p of Object.values(S.PLAN_TEMPLATES)){
  const prof=boatClass({hullClass:p.baseHull,planId:p.id}),d=S.deriveHull(p.sections);
  assert.equal(prof.seats,d.seats);assert.equal(prof.maxHp,d.hp);assert.equal(prof.speed,d.speed);assert.equal(prof.length,d.lengthM);assert.equal(prof.cargo,d.cargo);
  assert.notDeepEqual({seats:prof.seats,maxHp:prof.maxHp,speed:prof.speed},{seats:BOAT_CLASSES.freightPunt.seats,maxHp:BOAT_CLASSES.freightPunt.maxHp,speed:BOAT_CLASSES.freightPunt.speed},`${p.id} no longer sails as a plain punt`);
 }
 const small=S.deriveHull(S.PLAN_TEMPLATES.plankBoat.sections),big=S.deriveHull(S.PLAN_TEMPLATES.sailTrader.sections);
 assert.ok(big.cargo>small.cargo&&big.hp>small.hp&&big.draftM>small.draftM,'more sections, more hull');
});
