/** How two peoples stand after a town has gone its own way. The same for every people: friends who let each other go, wary neighbours, or enemies.
 *  A town let go in friendship keeps the road, the speech and the trade of its mother city; that is worth more than a town held by force. */
import type {Game} from '../sim';
import {registerStateSanitizer} from '../extensions';
import {nudgeSocietyRelation,declareSocietyHostility} from '../societyRelations';
import {commerceOf} from '../commerce/ties';
import {PARTINGS,type Parting} from './schema';

/** Where a people came from and how they parted. Leagues and old friendships read it. */
export type Mother={team:number;how:Parting;at:number};
const FRIENDS:Partial<Record<Parting,{trust:number;deals:number}>>={recognised:{trust:.3,deals:2},daughter:{trust:.4,deals:3}};
export function partWays(g:Game,parent:number,team:number,how:Parting){
 const t=g.tribe(team),f=FRIENDS[how];t.mother={team:parent,how,at:g.state.time};
 if(f){for(const [a,b] of [[parent,team],[team,parent]])nudgeSocietyRelation(g,a,b,{trust:f.trust,grievance:-.2});t.tension=0;
  const c=commerceOf(g),a=Math.min(parent,team),b=Math.max(parent,team);if(!c.pairs.some(p=>p.a===a&&p.b===b))c.pairs.push({a,b,deals:f.deals,worth:0,at:g.state.time});}
 else if(how==='expired'){nudgeSocietyRelation(g,team,parent,{trust:-.1,grievance:.2});nudgeSocietyRelation(g,parent,team,{trust:-.1});t.tension=Math.max(t.tension||0,.3);}
 else{declareSocietyHostility(g,team,parent);nudgeSocietyRelation(g,team,parent,{grievance:.4});t.compactUntil=0;t.tension=Math.max(t.tension||0,.6);}
}
export const isMotherOf=(g:Game,mother:number,team:number)=>g.tribe(team)?.mother?.team===mother;
registerStateSanitizer('settlements:mothers',s=>{for(const t of s.tribes??[]){const m=t?.mother as Partial<Mother>|undefined;if(m!==undefined&&!(m&&Number.isInteger(m.team)&&(PARTINGS as readonly unknown[]).includes(m.how)&&typeof m.at==='number'&&Number.isFinite(m.at)))delete t.mother;}});
