import type {Unit} from './types';
/** What a saved thief or pursuer must look like. Imports nothing, so that saving can read it. */
const n=(v:unknown)=>typeof v==='number'&&Number.isFinite(v);
export function validNightRaid(u:Unit){const p=u.prowl,q=u.nab;return(p===undefined||!!p&&['steal','burn','spy'].includes(p.deed)&&(p.news===undefined||!!p.news&&typeof p.news==='object'&&n(p.news.armed)&&n(p.news.people)&&n(p.news.power)&&n(p.news.lasts)&&n(p.news.food))&&['go','home'].includes(p.phase)&&n(p.building)&&n(p.owner)&&n(p.t))&&(q===undefined||!!q&&n(q.thief)&&n(q.until)&&n(q.t));}
