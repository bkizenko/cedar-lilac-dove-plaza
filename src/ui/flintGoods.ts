/** AGE6: what a player sees of flint. Pure view data: the label, emoji, tooltip fact and the stores rows. Flint only ever exists in shared-routes worlds with the
 * flint chain on, so a row appears only when the village actually holds some; default and hash worlds hold none and show nothing extra. */
export const FLINT_FACT='Flint is a hard, fine-grained chert that forms as nodules in chalk and limestone beds. Struck and flaked (knapped), it breaks to a keen edge, which is why Stone Age people made blades, axe heads and picks from it.';
export const FLINT_GOODS={
 flint:{label:'Flint',emoji:'\u{1F536}',tip:FLINT_FACT},
 flintAxe:{label:'Flint axes',emoji:'\u{1FA93}',tip:'Knapped flint axe heads cut timber faster than plain hafted stone and wear slower. Woodcutters draw the best axe in the stores.'},
 flintPick:{label:'Flint pickaxes',emoji:'⛏️',tip:'Knapped flint picks break stone faster than plain hafted stone and wear slower. Miners draw the best pick in the stores.'},
} as const;
export type FlintGoodKind=keyof typeof FLINT_GOODS;
export const FLINT_GOOD_KINDS=Object.keys(FLINT_GOODS) as FlintGoodKind[];
export type FlintStoreRow={kind:FlintGoodKind;label:string;emoji:string;tip:string;count:number};
/** Rows for the stock panel: each flint good the village holds, in order. Empty when it holds none. */
export function flintStoreRows(items:Partial<Record<string,number>>|undefined):FlintStoreRow[]{
 return FLINT_GOOD_KINDS.map(kind=>({kind,...FLINT_GOODS[kind],count:Math.floor(items?.[kind]||0)})).filter(r=>r.count>0);
}
/** Tooltip for a good picked in the trade lists, or null for any other good. */
export const tradeGoodTip=(kind:string):string|null=>kind==='flint'?FLINT_FACT:null;
