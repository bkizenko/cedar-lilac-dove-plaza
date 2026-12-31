/** Kinds of horsemen. All of them are riders (cavalry); the horse and the arms make the difference. An ordinary rider has no kind. */
export type HorseKind='light'|'lancer'|'chariot'|'bow'|'elephant';
export const HORSE_KINDS=['chariot','lightHorse','horseArcher','elephant','lancer'] as const;
export type HorseFieldKind=typeof HORSE_KINDS[number];
export const HORSES:Record<HorseFieldKind,{name:string;says:string;age:number;horse:HorseKind;hp:number;speed:number;range:number;dmg:number;rof:number}>={
 chariot:{name:'Chariot',says:'Two horses and a car. Breaks loose ranks. Clumsy, and stopped by steady spears.',age:1,horse:'chariot',hp:190,speed:9.2,range:3.2,dmg:17,rof:1.3},
 lightHorse:{name:'Light horse',says:'Fast. Rides down archers and runners.',age:2,horse:'light',hp:112,speed:12.5,range:2.3,dmg:12,rof:1},
 horseArcher:{name:'Horse archer',says:'Rides up, shoots, and is gone again. Weak hand to hand, and lost when the arrows run out.',age:2,horse:'bow',hp:100,speed:12.2,range:2.3,dmg:10,rof:1.1},
 elephant:{name:'War elephant',says:'Tramples ranks. Horses shy from it. Badly hurt it runs wild through friend and foe.',age:2,horse:'elephant',hp:760,speed:6.4,range:3.8,dmg:34,rof:2.1},
 lancer:{name:'Knight',says:'Heavy horse, armoured, with a couched lance. Charges home. Beware of steady spears.',age:3,horse:'lancer',hp:170,speed:10.5,range:3.1,dmg:21,rof:1.5},
};
export const isHorseKind=(k:string):k is HorseFieldKind=>(HORSE_KINDS as readonly string[]).includes(k);
/** How heavy the horse and the rider's arms are in a charge: light horse skirmish, lancers go through. */
export const horseWeight=(u:{horse?:HorseKind})=>u.horse==='light'?.7:u.horse==='lancer'?1.35:u.horse==='chariot'?1.5:u.horse==='elephant'?2.4:u.horse==='bow'?.6:1;
/** How high above the ground, and how far ahead of his place, a rider's feet or seat are: on the floor of the tower, on the car, in the saddle. The eye and the hand go with it.
 *  (Every mount once lifted the eye the same 1.3 m, which on an elephant is inside its ribs. The tower's own numbers: scene/haul/models.ts towerOf.) */
export const seatUp=(u:{type:string;horse?:HorseKind}):{up:number;ahead:number}=>u.type!=='cavalry'?{up:0,ahead:0}:u.horse==='elephant'?{up:2.74,ahead:-.26}:u.horse==='chariot'?{up:.62,ahead:-1.42}:{up:1.3,ahead:0};
