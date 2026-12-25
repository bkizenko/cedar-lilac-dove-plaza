/** The ships of the ages, from a raft of logs to a steel freighter, as sections for the yard (sections.ts spreads these in).
 * What makes a later ship better is all here: more hold for each hand aboard, deeper draught, stronger sides. What it costs is here too:
 * more timber in one place, rope, canvas, pitch, iron, coal, and a harbour deep enough to lie in.
 * Cargo is in carried-load units, two to one person's load. Pure data. */
import type {SectionDef} from './schema';
import type {PlanTemplate} from './sections';
const S=(d:Omit<SectionDef,'lengthM'|'beamM'|'draftM'|'hp'|'seats'|'crew'|'cargo'|'speed'|'seaworthiness'|'yard'|'maxPerHull'>&Partial<SectionDef>):SectionDef=>({lengthM:0,beamM:0,draftM:0,hp:0,seats:0,crew:0,cargo:0,speed:1,seaworthiness:1,yard:[],maxPerHull:1,...d});
const pay=(wood:number,cordage=0,more:Partial<SectionDef['cost']>={})=>({wood,stone:0,cordage,copper:0,...more});
export const HULL_SECTIONS:Readonly<Record<string,SectionDef>>=Object.freeze({
 // Any age
 'keel.logs':S({id:'keel.logs',slot:'keel',name:'Lashed logs',method:'hull.dugout',lengthM:5,beamM:2.4,draftM:.25,hp:120,seats:4,crew:1,cargo:24,speed:.62,wear:.004,cost:pay(26,2),workSeconds:70}),
 'keel.dugoutPair':S({id:'keel.dugoutPair',slot:'keel',name:'Two dugout hulls',method:'hull.dugout',lengthM:9,beamM:3.4,draftM:.45,hp:240,seats:10,crew:2,cargo:34,speed:1.02,seaworthiness:1.15,wear:.003,cost:pay(58,12),workSeconds:170}),
 'rig.clawSail':S({id:'rig.clawSail',slot:'rig',name:'Mat sail',method:'navigate.coastPiloting',crew:1,speed:1.18,cost:pay(6,6),workSeconds:40}),
 'keel.longDugout':S({id:'keel.longDugout',slot:'keel',name:'Long dugout with raised sides',method:'hull.dugout',lengthM:8.5,beamM:1.9,draftM:.4,hp:210,seats:12,crew:3,cargo:10,speed:1.28,armour:1.2,boarding:1,missiles:.9,role:'raider',wear:.004,cost:pay(54,10),workSeconds:150}),
 // Iron
 'shell.clinker':S({id:'shell.clinker',slot:'shell',name:'Lapped oak planks',method:'hull.keelOnSlipway',lengthM:10.2,beamM:2.8,draftM:.15,hp:260,seats:14,cargo:22,wear:.002,armour:.95,boarding:.7,missiles:.5,role:'boarder',cost:pay(52,8,{items:{pitch:2}}),workSeconds:150}),
 'propulsion.benches':S({id:'propulsion.benches',slot:'propulsion',name:'Rowing benches',method:'hull.dugout',seats:8,crew:3,speed:1.18,boarding:.5,cost:pay(14,4),workSeconds:60}),
 // Classical
 'shell.galley':S({id:'shell.galley',slot:'shell',name:'Long light hull',method:'hull.merchantHull',lengthM:12,beamM:2.9,draftM:.35,hp:320,seats:12,cargo:10,speed:1.05,armour:.9,missiles:.7,role:'rammer',cost:pay(90,10,{items:{pitch:2}}),workSeconds:210}),
 'fighting.ram':S({id:'fighting.ram',slot:'fighting',name:'Bronze-shod ram',method:'hull.merchantHull',hp:40,ram:1.5,cost:pay(10,2,{copper:10}),workSeconds:70}),
 'fighting.plank':S({id:'fighting.plank',slot:'fighting',name:'Boarding bridge',method:'hull.merchantHull',hp:10,boarding:1.1,speed:.94,seaworthiness:.85,role:'boarder',cost:pay(16,6,{copper:3}),workSeconds:60}),
 'fighting.engines':S({id:'fighting.engines',slot:'fighting',name:'Deck catapults',method:'fort.throwingEngine',hp:20,crew:2,speed:.95,missiles:1.1,role:'patrol',cost:pay(24,14,{copper:4}),workSeconds:120}),
 'shell.round':S({id:'shell.round',slot:'shell',name:'Round deep hull',method:'hull.merchantHull',lengthM:10,beamM:4.4,draftM:.75,hp:360,seats:6,crew:2,cargo:130,speed:.88,seaworthiness:1.15,wear:.001,armour:.95,role:'hauler',cost:pay(110,12,{items:{pitch:2}}),workSeconds:260}),
 // Medieval
 'shell.cog':S({id:'shell.cog',slot:'shell',name:'High-sided oak hull',method:'hull.cog',lengthM:14.5,beamM:5.3,draftM:.95,hp:560,seats:8,crew:3,cargo:230,speed:.95,seaworthiness:1.25,wear:.001,armour:.85,missiles:.5,boarding:.3,role:'hauler',cost:pay(150,14,{items:{pitch:4}}),workSeconds:340}),
 'fighting.castles':S({id:'fighting.castles',slot:'fighting',name:'Fighting castles',method:'hull.cog',hp:60,seats:10,speed:.95,armour:.92,boarding:.7,missiles:.8,role:'patrol',cost:pay(34,4),workSeconds:110}),
 'rig.great':S({id:'rig.great',slot:'rig',name:'Great square sail',method:'rig.sail',crew:1,speed:1.28,cost:pay(16,4,{items:{sailcloth:3,heavyRope:2}}),workSeconds:80}),
 'steering.rudder':S({id:'steering.rudder',slot:'steering',name:'Stern rudder',method:'hull.cog',crew:1,speed:1.03,seaworthiness:1.1,cost:pay(8,0,{iron:3}),workSeconds:40}),
 // Renaissance
 'shell.ocean':S({id:'shell.ocean',slot:'shell',name:'Ocean hull, planked edge to edge',method:'hull.galleon',lengthM:18,beamM:6,draftM:1.35,hp:900,seats:12,crew:4,cargo:400,speed:1,seaworthiness:1.4,wear:.0008,armour:.72,missiles:.4,role:'hauler',cost:pay(230,20,{iron:8,items:{pitch:6}}),workSeconds:460}),
 'rig.threeMasts':S({id:'rig.threeMasts',slot:'rig',name:'Three masts',method:'hull.galleon',crew:3,speed:1.42,seaworthiness:1.1,cost:pay(34,8,{items:{sailcloth:7,heavyRope:6}}),workSeconds:140}),
 'fighting.guns':S({id:'fighting.guns',slot:'fighting',name:'Gun deck',method:'arms.powder',hp:80,seats:8,crew:3,draftM:.1,speed:.96,missiles:2.6,armour:.95,role:'patrol',cost:pay(30,6,{iron:26}),workSeconds:180}),
 'fighting.lightGuns':S({id:'fighting.lightGuns',slot:'fighting',name:'Light guns',method:'arms.powder',hp:30,seats:4,crew:2,missiles:1.2,role:'patrol',cost:pay(14,3,{iron:10}),workSeconds:90}),
 // Industrial and after
 'shell.steamer':S({id:'shell.steamer',slot:'shell',name:'Iron-strapped hull',method:'hull.steamPacket',lengthM:20,beamM:6,draftM:1.45,hp:1250,seats:10,crew:2,cargo:760,speed:1,seaworthiness:1.45,wear:.0006,armour:.6,role:'hauler',cost:pay(150,10,{iron:40,items:{pitch:4}}),workSeconds:520}),
 'propulsion.steam':S({id:'propulsion.steam',slot:'propulsion',name:'Steam engine and paddles',method:'hull.steamPacket',crew:2,draftM:.2,hp:60,speed:1.75,cost:pay(10,0,{iron:10,items:{steamEngine:1}}),workSeconds:200}),
 'fighting.deckGun':S({id:'fighting.deckGun',slot:'fighting',name:'Deck gun',method:'hull.steamPacket',hp:40,seats:2,crew:2,missiles:1.5,armour:.95,role:'patrol',cost:pay(4,0,{iron:18}),workSeconds:140}),
 'fighting.turrets':S({id:'fighting.turrets',slot:'fighting',name:'Gun turrets',method:'hull.steelFreighter',hp:200,seats:4,crew:4,speed:.8,missiles:3,armour:.8,role:'patrol',cost:pay(4,0,{iron:20,items:{steel:12}}),workSeconds:300}),
 'shell.steel':S({id:'shell.steel',slot:'shell',name:'Riveted steel hull',method:'hull.steelFreighter',lengthM:24,beamM:7,draftM:1.8,hp:2100,seats:10,crew:2,cargo:1700,speed:1,seaworthiness:1.6,wear:.0004,armour:.45,role:'hauler',cost:pay(40,6,{items:{steel:26}}),workSeconds:620}),
 'propulsion.screw':S({id:'propulsion.screw',slot:'propulsion',name:'Engine and screw',method:'hull.steelFreighter',crew:2,draftM:.15,hp:80,speed:2.1,cost:pay(6,0,{items:{steamEngine:1,steel:6}}),workSeconds:240}),
});
export const SHIP_PLANS:Readonly<Record<string,PlanTemplate>>=Object.freeze({
 logRaft:{id:'logRaft',name:'Log raft',sections:['keel.logs'],medium:'water',baseHull:'freightPunt',note:'Slow and cheap; carries much for its price'},
 doubleCanoe:{id:'doubleCanoe',name:'Voyaging canoe',sections:['keel.dugoutPair','rig.clawSail'],medium:'water',baseHull:'scoutCanoe',art:'scoutCanoe',scale:1.75,note:'Two hulls and a deck between them: whole families cross open sea'},
 longCanoe:{id:'longCanoe',name:'Long war canoe',sections:['keel.longDugout'],medium:'water',baseHull:'scoutCanoe',art:'warCanoe',scale:1.55,war:true,note:'Twelve paddlers, quick to land and gone again'},
 longship:{id:'longship',name:'Longship',sections:['keel.timber','shell.clinker','propulsion.benches','rig.squareSail','steering.oar'],medium:'water',baseHull:'freightPunt',art:'longship',scale:1.6,war:true,note:'Shallow enough for any beach, fast under oar and sail'},
 warGalley:{id:'warGalley',name:'War galley',sections:['keel.timber','shell.galley','propulsion.benches','fighting.ram','rig.squareSail','steering.oar'],medium:'water',baseHull:'freightPunt',art:'galley',scale:1.55,war:true,note:'Rams, and carries archers'},
 bridgeGalley:{id:'bridgeGalley',name:'Boarding galley',sections:['keel.timber','shell.galley','propulsion.benches','fighting.plank','rig.squareSail','steering.oar'],medium:'water',baseHull:'freightPunt',art:'galley',scale:1.6,war:true,note:'Drops a spiked bridge on the enemy, and the soldiers walk across'},
 engineGalley:{id:'engineGalley',name:'Catapult galley',sections:['keel.timber','shell.galley','propulsion.benches','fighting.engines','rig.squareSail','steering.oar'],medium:'water',baseHull:'freightPunt',art:'galley',scale:1.7,war:true,note:'Bolts and stones reach well beyond a bowshot'},
 roundShip:{id:'roundShip',name:'Round ship',sections:['keel.timber','shell.round','rig.squareSail','steering.oar'],medium:'water',baseHull:'freightPunt',art:'knarr',scale:1.5,note:'Slow and deep: grain, oil and stone by the shipload'},
 cog:{id:'cog',name:'Cog',sections:['keel.timber','shell.cog','rig.great','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'sunCog',scale:1.25,note:'High sides are hard to board; few hands sail a great cargo'},
 castleCog:{id:'castleCog',name:'Fighting cog',sections:['keel.timber','shell.cog','fighting.castles','rig.great','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'sunCog',scale:1.3,war:true,note:'Archers shoot down from high castles; needs the wind'},
 oceanShip:{id:'oceanShip',name:'Ocean ship',sections:['keel.timber','shell.ocean','rig.threeMasts','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'sunCog',scale:1.55,note:'Three masts and a deep hold for the open sea'},
 gunShip:{id:'gunShip',name:'Gun ship',sections:['keel.timber','shell.ocean','rig.threeMasts','fighting.guns','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'manOfWar',scale:1.6,war:true,note:'Guns that reach far beyond a bowshot'},
 gunSloop:{id:'gunSloop',name:'Sloop',sections:['keel.timber','shell.clinker','rig.great','fighting.lightGuns','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'sloop',scale:1.35,war:true,note:'Small, quick to turn, a few guns on each side'},
 gunBoat:{id:'gunBoat',name:'Gunboat',sections:['keel.timber','shell.clinker','propulsion.steam','fighting.deckGun','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'gunboat',scale:1.4,war:true,fuel:3,note:'One quick gun, any wind'},
 turretShip:{id:'turretShip',name:'Turret ship',sections:['keel.timber','shell.steel','propulsion.screw','fighting.turrets','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'ironclad',scale:2,war:true,fuel:8,note:'Shells from turrets that turn every way'},
 steamer:{id:'steamer',name:'Steamer',sections:['keel.timber','shell.steamer','propulsion.steam','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'sunCog',scale:1.75,fuel:4,note:'Goes in any wind and eats coal'},
 freighter:{id:'freighter',name:'Steel freighter',sections:['keel.timber','shell.steel','propulsion.screw','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'sunCog',scale:2.1,fuel:7,note:'A whole town’s trade in one hull, and hardly anyone aboard'},
});
