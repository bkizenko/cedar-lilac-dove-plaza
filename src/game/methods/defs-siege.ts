/**
 * SIEGE1 method rows (riding and siege). Each is a `build`/`herd`/`fort` method, so it can be watched, taught, copied and lost, never researched.
 * Gate keys 'ride:*' and 'siege:*' are read by siege/gates.ts only in a game with state.siege.
 */
import type {MethodDef} from './schema';
const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];
const gate=(...gates:string[])=>({kind:'openGate' as const,gates});
export const SIEGE_METHOD_DEFS:readonly MethodDef[]=[
 {id:'herd.riding',family:'herd',name:'Riding a horse',parents:['herd.horseKeeping'],skill:'riding',minMastery:.05,evidence:[{counter:'built:stables',amount:1}],needs:{},incentives:ALL,
  trial:{prototype:{wood:2,items:{cordage:2},seconds:50}},effect:gate('ride:horseback'),eraHint:1},
 {id:'herd.tack',family:'herd',name:'Saddle and tack',parents:['herd.riding'],skill:'tanning',minMastery:.15,evidence:[],needs:{items:['leather']},incentives:ALL,
  trial:{prototype:{wood:2,items:{leather:3,cordage:1},seconds:60}},effect:gate('ride:tack'),eraHint:2},
 {id:'fort.ladders',family:'fort',name:'Assault ladders',parents:['arms.spearLine'],skill:'building',minMastery:.05,evidence:[{counter:'built:palisade',amount:1}],needs:{},incentives:ALL,
  trial:{prototype:{wood:8,items:{cordage:2},seconds:50}},effect:gate('siege:ladder'),eraHint:1},
 {id:'fort.batteringRam',family:'fort',name:'Battering ram',parents:['fort.ladders'],skill:'building',minMastery:.2,evidence:[],needs:{items:['cordage']},incentives:ALL,
  trial:{prototype:{wood:16,items:{cordage:2},seconds:70}},effect:gate('siege:ram'),eraHint:2},
 {id:'fort.siegeTower',family:'fort',name:'Siege tower',parents:['fort.batteringRam'],skill:'building',minMastery:.3,evidence:[],needs:{items:['cordage']},incentives:ALL,
  trial:{prototype:{wood:30,items:{cordage:4},seconds:100}},effect:gate('siege:tower'),eraHint:3},
 {id:'fort.throwingEngine',family:'fort',name:'Throwing engine',parents:['fort.batteringRam'],skill:'toolmaking',minMastery:.3,evidence:[],needs:{items:['cordage']},incentives:ALL,
  trial:{prototype:{wood:16,items:{cordage:8},seconds:90}},effect:gate('siege:catapult'),eraHint:3},
 {id:'fort.trebuchet',family:'fort',name:'Trebuchet',parents:['fort.throwingEngine','fort.siegeTower'],skill:'toolmaking',minMastery:.35,evidence:[],needs:{items:['cordage']},incentives:ALL,
  trial:{prototype:{wood:40,stone:20,items:{cordage:6},seconds:140}},effect:gate('siege:trebuchet'),eraHint:4},
 {id:'fort.mantlet',family:'fort',name:'Mantlets',parents:['fort.ladders'],skill:'building',minMastery:0.05,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:7,items:{cordage:1},seconds:40}},effect:gate('siege:mantlet'),eraHint:1},
 {id:'fort.ramp',family:'fort',name:'Siege ramps',parents:['fort.ladders'],skill:'building',minMastery:0.1,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:10,seconds:60}},effect:gate('siege:ramp'),eraHint:2},
 {id:'fort.mining',family:'fort',name:'Digging under walls',parents:['fort.ladders'],skill:'mining',minMastery:0.15,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:10,seconds:70}},effect:gate('siege:mine'),eraHint:2},
 {id:'fort.boltThrower',family:'fort',name:'Bolt thrower',parents:['fort.batteringRam'],skill:'toolmaking',minMastery:0.3,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:10,copper:2,items:{cordage:6},seconds:80}},effect:gate('siege:ballista'),eraHint:3},
 {id:'fort.pavise',family:'fort',name:'Standing shields',parents:['fort.mantlet'],skill:'building',minMastery:0.15,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:5,items:{rawHide:1},seconds:40}},effect:gate('siege:pavise'),eraHint:4},
 {id:'fort.bombard',family:'fort',name:'Great bombards',parents:['arms.mixPowder','arms.powder'],skill:'smithing',minMastery:0.45,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:20,seconds:140}},effect:gate('siege:bombard'),eraHint:5},
 {id:'fort.siegeCannon',family:'fort',name:'Siege cannon',parents:['fort.bombard'],skill:'smithing',minMastery:0.5,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:18,seconds:140}},effect:gate('siege:cannon'),eraHint:5},
 {id:'fort.mortar',family:'fort',name:'Mortars',parents:['fort.bombard'],skill:'smithing',minMastery:0.5,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:10,seconds:110}},effect:gate('siege:mortar'),eraHint:5},
 {id:'fort.heavyGun',family:'fort',name:'Heavy howitzers',parents:['arms.gunFoundry'],skill:'smithing',minMastery:0.6,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:10,seconds:160}},effect:gate('siege:heavyGun'),eraHint:7},
 {id:'fort.railwayGun',family:'fort',name:'Railway guns',parents:['fort.heavyGun'],skill:'smithing',minMastery:0.6,evidence:[],needs:{},incentives:ALL,
  trial:{prototype:{wood:20,seconds:200}},effect:gate('siege:railGun'),eraHint:7},
];
