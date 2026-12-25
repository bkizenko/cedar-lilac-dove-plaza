/** Kinds of horsemen. All of them are riders (cavalry); the horse and the arms make the difference. An ordinary rider has no kind. */
export type HorseKind='light'|'lancer';
export const HORSE_KINDS=['lightHorse','lancer'] as const;
export type HorseFieldKind=typeof HORSE_KINDS[number];
export const HORSES:Record<HorseFieldKind,{name:string;says:string;age:number;horse:HorseKind;hp:number;speed:number;range:number;dmg:number;rof:number}>={
 lightHorse:{name:'Light horse',says:'Fast. Rides down archers and runners.',age:2,horse:'light',hp:112,speed:12.5,range:2.3,dmg:12,rof:1},
 lancer:{name:'Lancer',says:'Charges home. Beware of steady spears.',age:3,horse:'lancer',hp:170,speed:10.5,range:3.1,dmg:21,rof:1.5},
};
export const isHorseKind=(k:string):k is HorseFieldKind=>(HORSE_KINDS as readonly string[]).includes(k);
/** How heavy the horse and the rider's arms are in a charge: light horse skirmish, lancers go through. */
export const horseWeight=(u:{horse?:HorseKind})=>u.horse==='light'?.7:u.horse==='lancer'?1.35:1;
