/** Fine things a family buys when it has more than it needs, keeps in its house and leaves to its children. Each piece is taken from the common store: nothing is made here.
 *  Leaf module (saved with the house, state.ts). */
export const TREASURE_KINDS=['gold','silver','glassPane','marbleSlab','wine','pottery'] as const;
export type Treasure=typeof TREASURE_KINDS[number];
export type Hoard=Partial<Record<Treasure,number>>;
type Row={/** in food, the trade table's own figure */worth:number;/** pieces of it the town keeps for its own works before any family may buy */keep:number;/** most that one house wants */most:number;name:[string,string]};
export const TREASURES:Record<Treasure,Row>={
 gold:{worth:36,keep:8,most:3,name:['gold cup','gold cups']},silver:{worth:21,keep:6,most:4,name:['silver bowl','silver bowls']},
 marbleSlab:{worth:9,keep:6,most:2,name:['carved marble','carved marbles']},glassPane:{worth:10,keep:4,most:3,name:['piece of fine glass','pieces of fine glass']},
 wine:{worth:3.5,keep:4,most:4,name:['jar of wine','jars of wine']},pottery:{worth:2.5,keep:8,most:3,name:['painted pot','painted pots']},
};
export const HOARD={/** share of what a house can spare that it puts into one piece */spend:.5,/** years a jar of wine lasts a house */wineYears:1.5} as const;
export const hoardWorth=(h:{fine?:Hoard})=>{let n=0;if(h.fine)for(const k of TREASURE_KINDS)n+=(h.fine[k]??0)*TREASURES[k].worth;return n;};
export const hoardPieces=(h:{fine?:Hoard})=>{let n=0;if(h.fine)for(const k of TREASURE_KINDS)n+=h.fine[k]??0;return n;};
export function hoardLine(h:{fine?:Hoard}):string{return h.fine?TREASURE_KINDS.filter(k=>h.fine![k]).map(k=>`${h.fine![k]} ${TREASURES[k].name[h.fine![k]===1?0:1]}`).join(', '):'';}
/** Whole pieces only: part of a hoard goes over to another house. */
export function passHoard(a:{fine?:Hoard},b:{fine?:Hoard},part:number){
 if(!a.fine||part<=0)return;for(const k of TREASURE_KINDS){const n=Math.floor((a.fine[k]??0)*part+1e-9);if(!n)continue;a.fine[k]=a.fine[k]!-n;if(!a.fine[k])delete a.fine[k];(b.fine??={})[k]=(b.fine[k]??0)+n;}
 if(!hoardPieces(a))delete a.fine;
}
export function cleanHoard(x:unknown):Hoard|undefined{
 if(!x||typeof x!=='object')return;const out:Hoard={};let any=false;for(const k of TREASURE_KINDS){const n=(x as Record<string,unknown>)[k];if(typeof n==='number'&&Number.isSafeInteger(n)&&n>0){out[k]=Math.min(99,n);any=true;}}return any?out:undefined;
}
