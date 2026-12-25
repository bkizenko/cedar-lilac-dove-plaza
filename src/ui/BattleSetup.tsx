import {useCallback,useEffect,useRef,useState} from 'react';
import {Castle,Mountain,PersonStanding,Play,RotateCcw,Sailboat,Shield,SlidersHorizontal,Tent,Trees,Waves} from 'lucide-react';
import type {Engine} from '../game/engine';
import {COMBAT_RANKS} from '../game/warfare';
import {GUNS,isGunKind} from '../game/guns';
import {armySize,beginFight,enemyTeam,FIELD,kindStep,mostGuns,plainTune,reinforce,rosterOf,sendAway,usualEnemy,type FieldKind,type FieldSettings,type Place} from '../game/battleField';
import {ageOfArmies,armyOf,TIMES} from '../game/battleTimes';
import {fieldSettings,openField,reopen,watchField} from '../game/battleOpen';
import {armyNow,FightBar,Troops,useNow} from './soldiers/FightBar';
import './BattleSetup.css';

const GROUNDS:[Place,string,typeof Trees][]=[['field','Field',Trees],['ford','River',Waves],['hill','Hill',Mountain],['attack','Storm',Castle],['defend','Defend',Shield],['land','Raid',Tent],['boat','Ships',Sailboat]];
type SideNow={n:number[];skill:number};
type Pick={time:number;place:Place;sides:[SideNow,SideNow]};
const KEEP='hearthwild:battle-pick',plain=():Pick=>({time:0,place:'field',sides:[{n:[...TIMES[0].ready],skill:2},{n:[...TIMES[0].ready],skill:2}]});
function last():Pick{
 try{const p=JSON.parse(localStorage.getItem(KEEP)??'null') as Pick|null;if(p&&TIMES[p.time]&&GROUNDS.some(g=>g[0]===p.place)&&p.sides?.length===2&&p.sides.every(s=>Array.isArray(s.n)&&s.n.length===TIMES[p.time].kinds.length&&s.n.every(Number.isFinite)&&s.n.some(n=>n>0)&&s.skill>=0&&s.skill<=5))return p;}catch{/* a page that keeps nothing */}
 return plain();
}
const settingsOf=(p:Pick):FieldSettings=>{const armies=p.sides.map(s=>armyOf(p.time,s.n,s.skill)) as FieldSettings['armies'];return{...fieldSettings(),place:p.place,enemy:usualEnemy(p.place),armies,age:ageOfArmies(armies),tune:plainTune()};};
/** Where fresh people come up: behind their own side. */
function behind(engine:Engine,side:0|1){
 const r=rosterOf(engine.game),up=(side?r.theirs:r.mine).filter(u=>u.hp>0&&!u.rout),foes=(side?r.mine:r.theirs).filter(u=>u.hp>0),mid=(l:typeof up)=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length});
 const at=up.length?mid(up):side?{x:-75,z:6}:{x:-75,z:58},foe=foes.length?mid(foes):{x:at.x,z:at.z+(side?1:-1)},d=Math.hypot(at.x-foe.x,at.z-foe.z)||1;
 for(let k=16;k>=0;k-=4){const p={x:at.x+(at.x-foe.x)/d*k,z:at.z+(at.z-foe.z)/d*k};if(engine.game.walkable(p.x,p.z))return p;}
 return at;
}

/** Everything about the battle is changed on the battle itself: more or fewer of any troop on either side, how good they are, the time and the ground. Before the fight the ranks are drawn up anew; during it, fresh people come up from behind. */
export default function BattleSetup({engine}:{engine:Engine}){
 const [pick,setPick]=useState(last),[edit,setEdit]=useState(true),now=useRef(pick),first=useRef(true),later=useRef<ReturnType<typeof setTimeout>>(undefined);
 const view=useNow(()=>({begun:!!engine.game.fieldOnly&&rosterOf(engine.game)?.startedAt!==null,fp:!!engine.firstPerson?.active,foe:armyNow(engine,1,edit?TIMES[now.current.time].kinds:[])}));
 const begun=!!view?.begun;
 useEffect(()=>{const t=setInterval(()=>watchField(engine,true),300);return()=>clearInterval(t);},[engine]);
 useEffect(()=>()=>clearTimeout(later.current),[]);
 const lay=useCallback((p:Pick,look:boolean)=>{clearTimeout(later.current);later.current=setTimeout(()=>openField(engine,settingsOf(p),look),look?0:140);},[engine]);
 useEffect(()=>{if(first.current){first.current=false;lay(now.current,true);}},[lay]);
 const keep=(p:Pick)=>{now.current=p;setPick(p);try{localStorage.setItem(KEEP,JSON.stringify(p));}catch{/* fine */}};
 const sideOf=(p:Pick,i:number,part:Partial<SideNow>):Pick=>({...p,sides:p.sides.map((s,j)=>j===i?{...s,...part}:s) as Pick['sides']});
 /** One more step of a kind, or one less. */
 const change=(i:0|1)=>(kind:FieldKind,by:1|-1)=>{
  const p=now.current,at=TIMES[p.time].kinds.indexOf(kind),step=kindStep(kind)*by;
  if(rosterOf(engine.game)?.startedAt!=null){if(by>0){reinforce(engine.game,fieldSettings(),i,kind,step,behind(engine,i));reopen(engine);}else sendAway(engine.game,i,kind,-step);engine.view.rebuild(engine.game);engine.pushHud();return;}
  if(at<0)return;const s=p.sides[i],crew=isGunKind(kind)?GUNS[kind].crew:1,room=Math.floor((FIELD.most-armySize(armyOf(p.time,s.n,s.skill)))/crew),to=Math.max(0,Math.min(s.n[at]+Math.min(step,room),isGunKind(kind)?mostGuns:FIELD.most)),n=s.n.map((v,j)=>j===at?to:v);
  if(!n.some(v=>v>0)||to===s.n[at])return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 /** The whole army a quarter bigger or smaller. */
 const resize=(i:0|1)=>(by:1|-1)=>{
  const p=now.current,kinds=TIMES[p.time].kinds;
  if(rosterOf(engine.game)?.startedAt!=null){for(const t of armyNow(engine,i,[]).tiles){const c=Math.max(1,Math.round(t.n/4));if(by>0)reinforce(engine.game,fieldSettings(),i,t.kind,c,behind(engine,i));else if(t.n>c)sendAway(engine.game,i,t.kind,c);}reopen(engine);engine.view.rebuild(engine.game);engine.pushHud();return;}
  const s=p.sides[i],n=s.n.map((v,j)=>v?Math.max(1,by>0?v+Math.max(1,Math.round(v/4)):v-Math.max(1,Math.round(v/5))):0).map((v,j)=>isGunKind(kinds[j])?Math.min(v,mostGuns):v);
  if(armySize(armyOf(p.time,n,s.skill))>FIELD.most)return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 const anew=(p:Pick,look=true)=>{keep(p);lay(p,look);};
 const skill=(i:0|1)=><span className="bs-skill" role="radiogroup" aria-label={`${i?'Theirs':'Yours'}: skill`}>{COMBAT_RANKS.map((r,k)=><button key={r} type="button" role="radio" aria-checked={pick.sides[i].skill===k} className={k<=pick.sides[i].skill?'is-lit':undefined} aria-label={r} title={r} onClick={()=>{const next=sideOf(now.current,i,{skill:k});if(begun){keep(next);Object.assign(fieldSettings(),{armies:settingsOf(next).armies});}else anew(next,false);}}><i/></button>)}</span>;
 if(view?.fp)return null;
 return <div className={'hw-battle'+(edit?' is-edit':'')}>
  <div className="bs-top">
   <div className="bs-bar"><button type="button" aria-pressed={edit} aria-label="Change the battle" title="Change the battle" onClick={()=>setEdit(!edit)}><SlidersHorizontal size={22}/></button>
    <button type="button" aria-label="Again" title="Again" onClick={()=>lay(now.current,true)}><RotateCcw size={21}/></button>
    <button type="button" aria-label="Fight as one of them" title="Fight as one of them (Y)" onClick={()=>engine.toggleFirstPerson()}><PersonStanding size={25}/></button></div>
   {edit&&<div className="bs-bar" role="radiogroup" aria-label="Time">{TIMES.map((t,i)=><button key={t.name} type="button" className="bs-time" role="radio" aria-checked={pick.time===i} onClick={()=>anew({...now.current,time:i,sides:now.current.sides.map(s=>({...s,n:[...t.ready]})) as Pick['sides']})}>{t.name}</button>)}</div>}
  </div>
  {edit&&<div className="bs-bar bs-grounds" role="radiogroup" aria-label="Ground">{GROUNDS.map(([k,n,I])=><button key={k} type="button" role="radio" aria-checked={pick.place===k} onClick={()=>anew({...now.current,place:k})}><I size={24}/>{n}</button>)}</div>}
  {view&&<div className="fb fb-foe"><Troops army={view.foe} side={1} change={edit?change(1):undefined} resize={edit?resize(1):undefined}/>{edit&&enemyTeam(pick.place)!==FIELD.raiders&&skill(1)}</div>}
  <div className="bs-foot">
   {!begun&&<button type="button" className="bs-start" onClick={()=>{setEdit(false);beginFight(engine.game,fieldSettings());engine.pushHud();}}><Play size={22} fill="currentColor"/>Fight</button>}
   {edit&&skill(0)}
   <FightBar engine={engine} shown={TIMES[pick.time].kinds} change={edit?change(0):undefined} resize={edit?resize(0):undefined}/>
  </div>
 </div>;
}
