import type {Game} from '../sim';
import type {Unit} from '../types';
import {formationOf} from '../combatDoctrine';
import {commanderOf} from '../commanders';
import {isRouted} from '../battleState';
import {fighter} from '../battle';
import {wholeCompanies} from './pack';

/** Everyone who stands with this one: those under the same leader, or in the same ranks. */
export function companyMates(g:Game,u:Unit):Unit[]{
 if(!fighter(u))return [u];if(commanderOf(g,u.id)?.kind==='army')return wholeCompanies(g,[u]).men.filter(o=>o===u||o.team===u.team&&fighter(o)&&!isRouted(o));
 const ids=formationOf(g,u)?.memberIds;return ids?g.state.units.filter(o=>o===u||ids.includes(o.id)&&fighter(o)&&!isRouted(o)):[u];
}
/** A click on a soldier takes the whole company. A click on one of the company already in hand takes that one alone, and once more lets go. With shift a company joins or leaves the rest. */
export function clickCompany(g:Game,u:Unit,additive:boolean):number[]|null{
 if(u.team!==0||!fighter(u))return null;const mates=companyMates(g,u);if(mates.length<2)return null;
 if(g.fieldOnly&&!additive)return mates.map(o=>o.id); // in a battle the company is the piece: a click never picks it apart
 const now=g.selectedUnits(),ids=mates.map(o=>o.id),inHand=new Set(now.map(o=>o.id)),all=ids.every(i=>inHand.has(i));
 if(additive)return all?now.filter(o=>!ids.includes(o.id)).map(o=>o.id):[...new Set([...inHand,...ids])];
 if(now.length===1&&now[0]===u)return [];
 return all&&now.length===ids.length?[u.id]:ids;
}
