import type {Game} from './sim';
import type {Building} from './types';
import {resolveGate} from './extensions';
/** Iron Age masonry. Game units, not mortar chemistry. Stone from the stores is burned with timber into lime at a kiln and
 * cut into dressed blocks at a quarry; both are paid production batches with a carrier, labour and delivery. Facing a
 * stone building spends dressed stone and lime from the stores for a one-time hardening of that building. */
export const MASONRY_RULES={version:1,minimumAge:2,
 limeStone:6,limeWood:3,limeOut:3,limeSeconds:70,
 dressStone:8,dressOut:6,dressSeconds:90,
 faceDressed:6,faceLime:2,faceHpFraction:.25,
 faceable:['stonewall','watchtower','barracks','keep','temple','market','house','townhall','warehouse','university'] as readonly string[]} as const;
export const MASONRY_RECIPES=['burnLime','dressStone'] as const;
export const isMasonryRecipe=(r:string)=>(MASONRY_RECIPES as readonly string[]).includes(r);
export function masonryAgeIssue(g:Game,team:number,recipe:string='burnLime'):string|null{
 const t=g.tribe(team);if(!t)return 'No such society';
 {const m=resolveGate(g,team,`recipe:${recipe}`);if(m!==undefined)return m;} // methods games (P1)
 return t.age<MASONRY_RULES.minimumAge?'Burning lime and dressing stone needs the Iron Age':null;
}
/** Is facing known here at all, whatever is in store? */
export function facingKnown(g:Game,team:number):boolean{const m=resolveGate(g,team,'facing');return m!==undefined?!m:(g.tribe(team)?.age??0)>=MASONRY_RULES.minimumAge;}
/** Blocks and mortar for one facing: what lies ready in the stores, and for the rest the raw stone and firewood that builders cut and burn beside the house. */
export function facingOnSite(g:Game,team:number):{wood:number;stone:number;dressed:number;lime:number}{
 const R=MASONRY_RULES,i=g.tribe(team).items??{},dressed=Math.min(R.faceDressed,Math.floor(i.dressedStone||0)),lime=Math.min(R.faceLime,Math.floor(i.lime||0)),batch=Math.ceil((R.faceLime-lime)/R.limeOut);
 return{dressed,lime,stone:Math.ceil((R.faceDressed-dressed)*R.dressStone/R.dressOut)+batch*R.limeStone,wood:batch*R.limeWood};
}
export function faceOnSite(g:Game,team:number,b:Building):boolean{
 const q=facingOnSite(g,team),t=g.tribe(team);if(b.faced||!facingKnown(g,team)||t.wood<q.wood||t.stone<q.stone)return false;g.spend(team,{wood:q.wood,stone:q.stone});
 t.items??={};if(q.dressed)t.items.dressedStone=(t.items.dressedStone||0)-q.dressed;if(q.lime)t.items.lime=(t.items.lime||0)-q.lime;hardenFace(b);return true;
}
function hardenFace(b:Building){const before=b.maxHp;b.maxHp=Math.round(b.maxHp*(1+MASONRY_RULES.faceHpFraction));b.hp=Math.min(b.maxHp,b.hp+(b.maxHp-before));b.faced=true;return before;}
export type FacingResult={accepted:boolean;reason:string};
export function facingIssue(g:Game,team:number,buildingId:number):string|null{
 const t=g.tribe(team),b=g.state.buildings.find(b=>b.id===buildingId);
 if(!t||!b||b.team!==team||b.hp<=0||!g.finished(b))return 'Choose one of your finished buildings';
 if(!MASONRY_RULES.faceable.includes(b.type))return 'Only stonework, homes, halls and storehouses can be faced with dressed stone';
 if(b.faced)return 'This building is already faced with dressed stone';
 {const m=resolveGate(g,team,'facing');if(m!==undefined){if(m)return m;}else if(t.age<MASONRY_RULES.minimumAge)return 'Facing needs the Iron Age';}
 const items=t.items||{};
 if((items.dressedStone||0)<MASONRY_RULES.faceDressed)return `Need ${MASONRY_RULES.faceDressed} dressed stone in the stores`;
 if((items.lime||0)<MASONRY_RULES.faceLime)return `Need ${MASONRY_RULES.faceLime} lime for mortar`;
 return null;
}
export function faceBuilding(g:Game,team:number,buildingId:number):FacingResult{
 const issue=facingIssue(g,team,buildingId);if(issue)return{accepted:false,reason:issue};
 const t=g.tribe(team),b=g.state.buildings.find(b=>b.id===buildingId)!,items=t.items!;
 items.dressedStone=(items.dressedStone||0)-MASONRY_RULES.faceDressed;items.lime=(items.lime||0)-MASONRY_RULES.faceLime;
 const before=hardenFace(b);
 return{accepted:true,reason:`Faced in dressed stone: ${before} to ${b.maxHp} hit points`};
}
