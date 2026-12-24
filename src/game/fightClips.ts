/** Written by tools/sfx/build.py; do not edit. Where every fighting sound sits in public/audio/sfx/fight.ogg: [start, length] in seconds.
 *  level: dB (A) of the loudest tenth of a second once scale is applied. */
export type FightClip='swingLight'|'swingHeavy'|'wood'|'hide'|'flesh'|'cut'|'bone'|'metal'|'stone'|'shield'|'bow'|'arrowFly'|'arrowWood'|'arrowGround'|'arrowFlesh'|'cry'|'roar'|'hurt'|'fall'|'run'|'hooves'|'horn'|'scrap';
export const FIGHT_FILE='/audio/sfx/fight',FIGHT_TYPES=['.ogg','.mp3'] as const,FIGHT_SECONDS=78.39,FIGHT_SCALE=1.1872;
export const FIGHT_CLIPS:Record<FightClip,readonly (readonly [number,number])[]>={
 swingLight:[[0.06,0.3],[0.42,0.3],[0.78,0.3],[1.14,0.3]],
 swingHeavy:[[1.5,0.38],[1.94,0.38],[2.38,0.38],[2.82,0.38]],
 wood:[[3.26,0.42],[3.74,0.42],[4.22,0.42],[4.7,0.42],[5.18,0.42],[5.66,0.42]],
 hide:[[6.14,0.34],[6.54,0.34],[6.94,0.34],[7.34,0.34],[7.74,0.34]],
 flesh:[[8.14,0.34],[8.54,0.34],[8.94,0.34],[9.34,0.34],[9.74,0.34],[10.14,0.34]],
 cut:[[10.54,0.36],[10.96,0.36],[11.38,0.36],[11.8,0.36],[12.22,0.36]],
 bone:[[12.64,0.34],[13.04,0.34],[13.44,0.34],[13.84,0.34]],
 metal:[[14.24,0.46],[14.76,0.46],[15.28,0.46],[15.8,0.46],[16.32,0.46],[16.84,0.46]],
 stone:[[17.36,0.32],[17.74,0.32],[18.12,0.32],[18.5,0.32]],
 shield:[[18.88,0.44],[19.38,0.44],[19.88,0.44],[20.38,0.44],[20.88,0.44]],
 bow:[[21.38,0.34],[21.78,0.34],[22.18,0.34],[22.58,0.34]],
 arrowFly:[[22.98,0.42],[23.46,0.42],[23.94,0.42],[24.42,0.42]],
 arrowWood:[[24.9,0.26],[25.22,0.26],[25.54,0.26],[25.86,0.26]],
 arrowGround:[[26.18,0.24],[26.48,0.24],[26.78,0.24]],
 arrowFlesh:[[27.08,0.26],[27.4,0.26],[27.72,0.26]],
 cry:[[28.04,0.85],[28.95,0.85],[29.86,0.85],[30.77,0.85],[31.68,0.85],[32.59,0.85],[33.5,0.85],[34.41,0.85],[35.32,0.85]],
 roar:[[36.23,2.5],[38.79,2.5],[41.35,2.5],[43.91,2.5]],
 hurt:[[46.47,0.55],[47.08,0.55],[47.69,0.55],[48.3,0.55],[48.91,0.55],[49.52,0.55],[50.13,0.55],[50.74,0.55]],
 fall:[[51.35,0.62],[52.03,0.62],[52.71,0.62],[53.39,0.62],[54.07,0.62]],
 run:[[54.75,1.25],[56.06,1.25],[57.37,1.25],[58.68,1.25]],
 hooves:[[59.99,1.3],[61.35,1.3],[62.71,1.3],[64.07,1.3]],
 horn:[[65.43,2.1],[67.59,2.1]],
 scrap:[[69.75,2.1],[71.91,2.1],[74.07,2.1],[76.23,2.1]],
};
export const FIGHT_LEVEL:Record<FightClip,number>={swingLight:-32,swingHeavy:-30,wood:-22,hide:-23,flesh:-23,cut:-24,bone:-23,metal:-24,stone:-23,shield:-22,bow:-27,arrowFly:-31,arrowWood:-24,arrowGround:-29,arrowFlesh:-25,cry:-23,roar:-20,hurt:-25,fall:-25,run:-28,hooves:-24,horn:-19,scrap:-22};
