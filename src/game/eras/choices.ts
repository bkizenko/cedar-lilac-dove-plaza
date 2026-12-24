/** Things only a ruler can decide, offered on a building's card or in a report: shut the tap, send the planes, answer an alarm. An age registers its own; the screen and the
 *  one command ('settlement-decision', option 'era:<key>:<building>:<answer>') are shared. Rivals and Auto call the same functions directly, never this list. */
import type {Game} from '../sim';
import type {Building} from '../types';
export type Choice={/** letters, digits and dashes */answer:string;label:string;/** why it cannot be done now */blocked?:string|null};
export type Outcome={ok:boolean;reason:string};
type Row={list:(g:Game,b:Building)=>Choice[];run:(g:Game,b:Building|undefined,answer:string)=>Outcome};
const rows=new Map<string,Row>();
export const registerChoices=(key:string,row:Row)=>{rows.set(key,row);};
export const choiceId=(key:string,building:number,answer:string)=>`era:${key}:${building}:${answer}`;
export function choicesFor(g:Game,b:Building):(Choice&{id:string})[]{
 if(b.team!==0||b.hp<=0||!g.finished(b))return [];
 return [...rows].flatMap(([key,r])=>r.list(g,b).map(c=>({...c,id:choiceId(key,b.id,c.answer)})));
}
/** undefined = not an answer of this kind. A building-bound choice needs that building; reports use 0. */
export function answerEraChoice(g:Game,id:string):Outcome|undefined{
 const m=/^era:([a-z]+):(\d+):([a-zA-Z0-9-]+)$/.exec(id);if(!m)return undefined;const row=rows.get(m[1]);if(!row)return undefined;
 const at=Number(m[2]),b=at?g.state.buildings.find(b=>b.id===at&&b.team===0&&b.hp>0):undefined;if(at&&!b)return{ok:false,reason:'That building is gone'};
 if(b){const c=row.list(g,b).find(c=>c.answer===m[3]);if(!c)return{ok:false,reason:'That can no longer be done'};if(c.blocked)return{ok:false,reason:c.blocked};}
 return row.run(g,b,m[3]);
}
