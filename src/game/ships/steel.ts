/** Fighting ships that need no wind: the ironclad, the destroyer, the battleship and the submarine. They burn coal or motor fuel as they go
 * (sea/bunkers.ts) and shoot what `SHIP_ARMS` says (sea/war.ts). Pure data, spread into the yard's tables by hulls.ts. */
import type {SectionDef} from './schema';
import type {PlanTemplate} from './sections';
const S=(d:Omit<SectionDef,'lengthM'|'beamM'|'draftM'|'hp'|'seats'|'crew'|'cargo'|'speed'|'seaworthiness'|'yard'|'maxPerHull'>&Partial<SectionDef>):SectionDef=>({lengthM:0,beamM:0,draftM:0,hp:0,seats:0,crew:0,cargo:0,speed:1,seaworthiness:1,yard:[],maxPerHull:1,...d});
const pay=(wood:number,iron:number,items:Record<string,number>={},cordage=0)=>({wood,stone:0,cordage,copper:0,...(iron?{iron}:{}),items}) as SectionDef['cost'];
export const STEEL_SECTIONS:Readonly<Record<string,SectionDef>>=Object.freeze({
 'shell.ironclad':S({id:'shell.ironclad',slot:'shell',name:'Hull under iron plates',method:'hull.steamPacket',lengthM:21,beamM:6.4,draftM:1.5,hp:2800,seats:12,crew:3,cargo:60,speed:.86,seaworthiness:1.2,wear:.0007,armour:.4,role:'patrol',cost:pay(130,90,{steel:6},8),workSeconds:420}),
 'fighting.turrets':S({id:'fighting.turrets',slot:'fighting',name:'Two gun turrets',method:'arms.fieldBattery',hp:120,crew:3,missiles:3.4,role:'patrol',cost:pay(6,30,{fieldGun:2}),workSeconds:200}),
 'shell.destroyer':S({id:'shell.destroyer',slot:'shell',name:'Long narrow steel hull',method:'hull.steelFreighter',lengthM:23,beamM:4.4,draftM:1.2,hp:3000,seats:10,crew:2,cargo:20,speed:1.35,seaworthiness:1.35,wear:.0006,armour:.62,role:'raider',cost:pay(14,0,{steel:22},4),workSeconds:380}),
 'fighting.quickGuns':S({id:'fighting.quickGuns',slot:'fighting',name:'Quick guns',method:'arms.gunFoundry',hp:60,crew:3,missiles:2.8,role:'patrol',cost:pay(0,0,{fieldGun:2,steel:4}),workSeconds:160}),
 'shell.battleship':S({id:'shell.battleship',slot:'shell',name:'Armoured steel hull',method:'hull.steelFreighter',lengthM:34,beamM:8.4,draftM:1.9,hp:11000,seats:18,crew:4,cargo:60,speed:.95,seaworthiness:1.6,wear:.0004,armour:.26,role:'patrol',cost:pay(30,0,{steel:58},8),workSeconds:760}),
 'fighting.bigGuns':S({id:'fighting.bigGuns',slot:'fighting',name:'Big gun turrets',method:'arms.gunFoundry',hp:260,crew:5,missiles:6.5,role:'patrol',cost:pay(0,0,{fieldGun:5,steel:14}),workSeconds:340}),
 'shell.carrier':S({id:'shell.carrier',slot:'shell',name:'Long hull under a flat deck',method:'hull.steelFreighter',lengthM:38,beamM:8.6,draftM:1.8,hp:9000,seats:16,crew:4,cargo:60,speed:1.02,seaworthiness:1.6,wear:.0004,armour:.5,role:'patrol',cost:pay(60,0,{steel:52},8),workSeconds:740}),
 'fighting.flightDeck':S({id:'fighting.flightDeck',slot:'fighting',name:'Flight deck and light guns',method:'arms.gunFoundry',hp:120,crew:4,missiles:1.6,role:'patrol',cost:pay(20,0,{fieldGun:1,steel:12}),workSeconds:320}),
 'shell.submarine':S({id:'shell.submarine',slot:'shell',name:'Pressure hull',method:'hull.steelFreighter',lengthM:19,beamM:3.4,draftM:1.6,hp:1500,seats:6,crew:2,cargo:4,speed:.8,seaworthiness:1.5,wear:.0006,armour:.8,role:'raider',cost:pay(6,0,{steel:24,copperWire:6},0),workSeconds:420}),
 'fighting.torpedoes':S({id:'fighting.torpedoes',slot:'fighting',name:'Torpedo tubes',method:'arms.gunFoundry',hp:20,crew:2,missiles:5,role:'raider',cost:pay(0,0,{shell:6,steel:4}),workSeconds:160}),
 // The Solar age: rail guns, light, a reactor that asks for a rod now and then
 'shell.trimaran':S({id:'shell.trimaran',slot:'shell',name:'Three hulls, sharp and light',method:'tool.robots',lengthM:27,beamM:9,draftM:.9,hp:7000,seats:9,crew:2,cargo:20,speed:1.6,seaworthiness:1.6,wear:.0004,armour:.5,role:'raider',cost:pay(0,0,{steel:26,microchip:6,battery:4},0),workSeconds:420}),
 'fighting.beams':S({id:'fighting.beams',slot:'fighting',name:'Two beam turrets',method:'record.network',hp:80,crew:2,missiles:4.2,role:'patrol',cost:pay(0,0,{microchip:8,battery:8,steel:4}),workSeconds:240}),
 'shell.stealth':S({id:'shell.stealth',slot:'shell',name:'Leaning armoured hull',method:'tool.robots',lengthM:36,beamM:8.2,draftM:1.8,hp:18000,seats:14,crew:3,cargo:40,speed:1.1,seaworthiness:1.7,wear:.0003,armour:.22,role:'patrol',cost:pay(0,0,{steel:64,microchip:10,battery:4},0),workSeconds:820}),
 'fighting.railGuns':S({id:'fighting.railGuns',slot:'fighting',name:'Rail guns',method:'record.network',hp:260,crew:3,missiles:7.5,role:'patrol',cost:pay(0,0,{steel:16,microchip:10,battery:10}),workSeconds:380}),
 'shell.deep':S({id:'shell.deep',slot:'shell',name:'Deep pressure hull',method:'tool.robots',lengthM:28,beamM:4.4,draftM:2.2,hp:5200,seats:8,crew:2,cargo:10,speed:1.15,seaworthiness:1.8,wear:.0003,armour:.6,role:'raider',cost:pay(0,0,{steel:40,microchip:8,copperWire:8},0),workSeconds:560}),
 'fighting.homing':S({id:'fighting.homing',slot:'fighting',name:'Homing torpedoes',method:'record.network',hp:20,crew:2,missiles:7,role:'raider',cost:pay(0,0,{shell:6,microchip:6,steel:4}),workSeconds:200}),
 'propulsion.atom':S({id:'propulsion.atom',slot:'propulsion',name:'Ship reactor',method:'power.reactor',crew:1,draftM:.1,hp:80,speed:2.4,cost:pay(0,0,{fuelRod:1,steel:10,engineSet:1}),workSeconds:320}),
 'propulsion.motor':S({id:'propulsion.motor',slot:'propulsion',name:'Motor engines',method:'power.engineSet',crew:2,draftM:.1,hp:60,speed:2.3,cost:pay(0,0,{engineSet:1,steel:4}),workSeconds:200}),
});
export const STEEL_PLANS:Readonly<Record<string,PlanTemplate>>=Object.freeze({
 ironclad:{id:'ironclad',name:'Ironclad',sections:['keel.timber','shell.ironclad','propulsion.steam','fighting.turrets','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'ironclad',war:true,fuel:4,note:'Iron sides and turning turrets. Slow, burns coal'},
 destroyer:{id:'destroyer',name:'Destroyer',sections:['keel.timber','shell.destroyer','propulsion.motor','fighting.quickGuns','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'destroyer',war:true,fuel:3,burns:'motorFuel',note:'Fast. Hears submarines and hunts them'},
 battleship:{id:'battleship',name:'Battleship',sections:['keel.timber','shell.battleship','propulsion.motor','fighting.bigGuns','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'battleship',war:true,fuel:8,burns:'motorFuel',note:'Reaches far inland. Costs a fortune in steel and fuel'},
 carrier:{id:'carrier',name:'Aircraft carrier',sections:['keel.timber','shell.carrier','propulsion.motor','fighting.flightDeck','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'carrier',war:true,fuel:8,burns:'motorFuel',note:'Stays far off and sends its planes. Weak when ships come near'},
 beamFrigate:{id:'beamFrigate',name:'Beam frigate',sections:['keel.timber','shell.trimaran','propulsion.atom','fighting.beams','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'trimaran',war:true,fuel:.1,burns:'fuelRod',note:'Three hulls, very fast. Beams never miss for want of shells, but reach only as far as the eye'},
 railCruiser:{id:'railCruiser',name:'Rail cruiser',sections:['keel.timber','shell.stealth','propulsion.atom','fighting.railGuns','steering.rudder'],medium:'water',baseHull:'freightPunt',art:'stealth',war:true,fuel:.2,burns:'fuelRod',note:'Rail guns that outreach every battleship. Slow to charge'},
 deepHunter:{id:'deepHunter',name:'Deep hunter',sections:['keel.timber','shell.deep','propulsion.atom','fighting.homing','steering.rudder'],medium:'underwater',baseHull:'freightPunt',art:'deepSub',war:true,fuel:.1,burns:'fuelRod',note:'Stays down for months. Torpedoes that follow their mark'},
 submarine:{id:'submarine',name:'Submarine',sections:['keel.timber','shell.submarine','propulsion.motor','fighting.torpedoes','steering.rudder'],medium:'underwater',baseHull:'freightPunt',art:'submarine',war:true,fuel:2,burns:'motorFuel',note:'Unseen until close. Torpedoes sink big ships'},
});
/** What a ship shoots. reach and stand-off in metres, seconds between shots, harm to a hull and to what stands ashore, what one shot takes from the stores. */
export type ShipArms={reach:number;off:number;every:number;ball:number;shore:number;ammo:'gunpowder'|'shell'|'battery';/** turrets turn; other guns stand along the sides */turret?:true;/** strikes under the armour */low?:true};
export const SHIP_ARMS:Readonly<Record<string,ShipArms>>=Object.freeze({
 'fighting.guns':{reach:70,off:34,every:5,ball:46,shore:30,ammo:'gunpowder'},
 'fighting.turrets':{reach:88,off:46,every:4.5,ball:80,shore:34,ammo:'gunpowder',turret:true},
 'fighting.quickGuns':{reach:85,off:48,every:2.6,ball:38,shore:14,ammo:'shell',turret:true},
 'fighting.bigGuns':{reach:135,off:84,every:6,ball:112,shore:42,ammo:'shell',turret:true},
 'fighting.flightDeck':{reach:60,off:135,every:5,ball:16,shore:0,ammo:'shell',turret:true},
 'fighting.beams':{reach:82,off:46,every:1.8,ball:34,shore:12,ammo:'battery',turret:true},
 'fighting.railGuns':{reach:175,off:110,every:7.5,ball:190,shore:60,ammo:'battery',turret:true},
 'fighting.homing':{reach:74,off:48,every:11,ball:170,shore:0,ammo:'shell',turret:true,low:true},
 'fighting.torpedoes':{reach:52,off:34,every:12,ball:120,shore:0,ammo:'shell',turret:true,low:true},
});
export const FARTHEST=Math.max(...Object.values(SHIP_ARMS).map(a=>a.reach));
