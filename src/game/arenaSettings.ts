import {ARENA_TYPES,GROUNDS,type Ground,type Side} from './combatArena';
import {FORMATION_KINDS,FORMATION_RULES} from './formations';

/** What may be bent on the test field. All 1: the game exactly as it is. */
export const DIALS=[
 ['health','Health',.25,3],['damage','Damage',.25,3],['reach','Reach',.6,2],['walk','Walking speed',.5,2],['run','Running speed',.5,2],
 ['nerve','Nerve before running',.25,5],['chase','Chase length',.25,4],['bowRange','Archer range',.5,2],['reload','Archer reload time',.4,3],['charge','Charge weight',.25,4],
] as const;
export type Dials=Record<typeof DIALS[number][0],number>;
export const plainDials=():Dials=>Object.fromEntries(DIALS.map(d=>[d[0],1])) as Dials;
export type BattleSettings={sides:[Side,Side];ground:Ground;dials:[Dials,Dials]};
/** One short line that says the whole set-up; only what differs from the game is listed. */
export function settingsText(s:BattleSettings):string{
 const side=(x:Side)=>[x.count,x.type,x.formation,...(x.armour?['armour']:[]),...(x.skill?['skill'+x.skill]:[]),...(x.back?['behind:'+x.back.count+':'+x.back.type]:[])].join(' ');
 const dials=(d:Dials)=>DIALS.filter(([k])=>d[k]!==1).map(([k])=>k+'='+d[k]).join(' ')||'as in the game';
 return `Hearthwild battle | ${side(s.sides[0])} | ${side(s.sides[1])} | ${s.ground} | ${dials(s.dials[0])} | ${dials(s.dials[1])}`;
}
export function readSettings(text:string):BattleSettings|null{
 const p=text.trim().split('|').map(t=>t.trim());if(p.length!==6||p[0]!=='Hearthwild battle'||!(GROUNDS as readonly string[]).includes(p[3]))return null;
 const weapon=(t:string|undefined):t is Side['type']=>(ARENA_TYPES as readonly string[]).includes(t??''),number=(t:string|undefined)=>{const n=Number(t);return Number.isInteger(n)&&n>=1&&n<=FORMATION_RULES.maximumMembers?n:0;};
 const side=(t:string):Side|null=>{
  const [count,type,formation,...more]=t.split(/\s+/),n=number(count),kind=FORMATION_KINDS.find(k=>k===formation);if(!n||!weapon(type)||!kind)return null;const s:Side={type,count:n,formation:kind};
  for(const m of more){const b=/^behind:(\d+):(\w+)$/.exec(m),k=/^skill([1-5])$/.exec(m);if(m==='armour')s.armour=true;else if(k)s.skill=Number(k[1]);else if(b&&number(b[1])&&weapon(b[2]))s.back={count:number(b[1]),type:b[2]};else return null;}
  return s;};
 const dials=(t:string):Dials|null=>{const d=plainDials();if(t==='as in the game')return d;for(const m of t.split(/\s+/)){const [k,v]=m.split('='),row=DIALS.find(r=>r[0]===k),n=Number(v);if(!row||!(n>=row[2]&&n<=row[3]))return null;d[row[0]]=n;}return d;};
 const a=side(p[1]),b=side(p[2]),x=dials(p[4]),y=dials(p[5]);return a&&b&&x&&y?{sides:[a,b],ground:p[3] as Ground,dials:[x,y]}:null;
}
