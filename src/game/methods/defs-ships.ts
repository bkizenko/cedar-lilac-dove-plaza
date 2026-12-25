/**
 * SHP1 sectional ship method rows (claude/DESIGN-discovery-and-empire-abstraction.md sections 2 and 3.6 stage B).
 * Two new hull methods open the sections that did not exist before: a keel laid on a slipway, and deck beams
 * (planked deck and decked hold). The other SHP1 sections name methods already in the table (hull.dugout,
 * hull.plankedHull, rig.sail); see src/game/ships/sections.ts. Read only when state.ships exists.
 * eraHint is the age the section needs when state.methods is absent (methods off: legacy age rule).
 */
import type {MethodDef} from './schema';

const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];

export const SHIP_METHOD_DEFS:readonly MethodDef[]=[
 {id:'hull.keelOnSlipway',family:'hull',name:'Laying a keel on a slipway',parents:['hull.plankedHull'],skill:'shipwright',minMastery:.2,
  evidence:[{counter:'built:dock',amount:1}],needs:{},incentives:ALL,
  trial:{prototype:{wood:16,items:{cordage:2},seconds:90,site:'dock'}},effect:{kind:'openSection',sections:['keel.timber']},eraHint:2},
 {id:'hull.deckBeams',family:'hull',name:'Deck beams and a closed hold',parents:['hull.keelOnSlipway'],skill:'shipwright',minMastery:.3,
  evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:20,items:{cordage:4},seconds:100,site:'dock'}},effect:{kind:'openSection',sections:['deck.planked','hold.decked']},eraHint:3},
 {id:'hull.steelFreighter',family:'hull',name:'Steel hull and screw',parents:['hull.steamPacket'],skill:'shipwright',minMastery:.5,
  evidence:[{counter:'stock:steel',amount:6}],needs:{site:'dock'},incentives:ALL,
  trial:{prototype:{wood:10,items:{steel:4},seconds:180,site:'dock'}},effect:{kind:'openSection',sections:['shell.steel','propulsion.screw']},eraHint:7},
];
