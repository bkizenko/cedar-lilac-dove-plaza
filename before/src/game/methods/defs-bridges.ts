/**
 * F1 bridge method rows (claude/DESIGN-forces-layer.md 2.2a). Each bridge technique is a `build` method, so it can be
 * watched, taught, copied and lost. Gate keys are 'bridge:<kind>'; bridgeSpans.bridgeTechniqueLock asks for them only in
 * a game that runs the forces layer (state.forces), so methods games without the layer keep B2's gates.
 * Evidence uses counters the sim already keeps ('built:bridge' counts every finished bridge of any kind).
 * Chain suspension is a later phase (design section 8) and has no row.
 */
import type {MethodDef} from './schema';

const gate=(...gates:string[])=>({kind:'openGate' as const,gates});
const ev=(counter:string,amount:number)=>({counter,amount});
const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];

export const BRIDGE_METHOD_DEFS:readonly MethodDef[]=[
 {id:'build.beamBridge',family:'build',name:'Beam bridge',parents:[],skill:'building',minMastery:0,evidence:[],needs:{},incentives:[],trial:{prototype:{seconds:0}},effect:gate('bridge:beam'),eraHint:0},
 {id:'build.pileBent',family:'build',name:'Pile bents (trestle bridge)',parents:['build.beamBridge'],skill:'building',minMastery:.15,
  evidence:[ev('built:bridge',1),ev('stock:cordage',4)],needs:{items:['cordage']},incentives:ALL,
  trial:{prototype:{wood:16,stone:2,items:{cordage:4},seconds:70}},effect:gate('bridge:trestle'),eraHint:0},
 {id:'build.stoneArch',family:'build',name:'Stone arch bridge',parents:['build.pileBent','build.stoneDressing'],skill:'building',minMastery:.3,
  evidence:[ev('practice:dressStone',3),ev('practice:burnLime',1),ev('built:bridge',2)],needs:{items:['dressedStone','lime']},incentives:ALL,
  trial:{prototype:{wood:12,stone:24,items:{dressedStone:4,lime:2},seconds:120}},effect:gate('bridge:arch'),eraHint:2},
 {id:'build.timberTruss',family:'build',name:'Timber truss bridge',parents:['build.pileBent','metal.ironSmelting'],skill:'building',minMastery:.35,
  evidence:[ev('built:bridge',3)],needs:{items:['cordage']},incentives:ALL,
  trial:{prototype:{wood:30,stone:4,items:{cordage:4},seconds:120}},effect:gate('bridge:truss'),eraHint:3},
 {id:'build.ropeSuspension',family:'build',name:'Rope suspension bridge',parents:['build.beamBridge','fibre.handTwist'],skill:'building',minMastery:.2,
  evidence:[ev('stock:cordage',24),ev('built:bridge',1)],needs:{items:['cordage']},incentives:ALL,
  trial:{prototype:{wood:8,items:{cordage:12},seconds:80}},effect:gate('bridge:suspension'),eraHint:1},
];
