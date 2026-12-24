/** Seam between the ladder ticks and the methods package. Nothing is imported here, so the ladder data files stay free of import cycles;
 * index.ts plugs in the rules (stockWorkRules.ts). Without them every answer is the old age rule. */
import type {Game} from '../sim';
export const stockWork:{knowsStockWork(g:Game,team:number,recipe:string,oldRule:boolean):boolean;noteStockWork(g:Game,team:number,recipe:string):void;stuffWanted(g:Game,team:number,item:string):boolean}=
 {knowsStockWork:(_g,_t,_r,old)=>old,noteStockWork:()=>{},stuffWanted:()=>false};
// Register function declarations without evaluating any of the rule
// module's dependencies while the methods package is initialising.
export function registerStockWork(
 knows:typeof stockWork.knowsStockWork,
 note:typeof stockWork.noteStockWork,
 wanted:typeof stockWork.stuffWanted,
){
 stockWork.knowsStockWork=knows;
 stockWork.noteStockWork=note;
 stockWork.stuffWanted=wanted;
}
export const knowsStockWork=(g:Game,team:number,recipe:string,oldRule:boolean)=>stockWork.knowsStockWork(g,team,recipe,oldRule);
export const noteStockWork=(g:Game,team:number,recipe:string)=>stockWork.noteStockWork(g,team,recipe);
export const stuffWanted=(g:Game,team:number,item:string)=>stockWork.stuffWanted(g,team,item);
