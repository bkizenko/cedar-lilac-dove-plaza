/** AGE6C: what a player sees of the copper chain Auto runs after the first age-up. Pure view data: rows for the stores pane, shown only for goods the village holds (none at age 0 or in default worlds). */
export const BRONZE_GOODS={
 copperOre:{label:'Copper ore',emoji:'\u{1FAA8}',tip:'Ore dug from a live copper node near the hearth. A kiln smelts 8 ore with 2 charcoal into 4 usable copper.'},
 charcoal:{label:'Charcoal',emoji:'\u{2B1B}',tip:'Logs burned in a covered clamp at a hearth. Smelting needs charcoal for the heat.'},
 copperAxe:{label:'Copper axes',emoji:'\u{1FA93}',tip:'Cast at a forge from 2 copper. Woodcutters draw the best axe in the stores and it wears slower than stone or flint.'},
 copperPick:{label:'Copper pickaxes',emoji:'⛏️',tip:'Cast at a forge from 2 copper. Miners draw the best pick in the stores.'},
} as const;
export type BronzeGoodKind=keyof typeof BRONZE_GOODS;
export const BRONZE_GOOD_KINDS=Object.keys(BRONZE_GOODS) as BronzeGoodKind[];
export type BronzeStoreRow={kind:BronzeGoodKind;label:string;emoji:string;tip:string;count:number};
/** Rows for the stock panel: each copper-chain good the village holds, in order. Empty when it holds none. */
export function bronzeStoreRows(items:Partial<Record<string,number>>|undefined):BronzeStoreRow[]{
 return BRONZE_GOOD_KINDS.map(kind=>({kind,...BRONZE_GOODS[kind],count:Math.floor(items?.[kind]||0)})).filter(r=>r.count>0);
}
