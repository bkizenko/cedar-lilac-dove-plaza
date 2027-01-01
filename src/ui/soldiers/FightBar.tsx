import {useEffect,useRef,useState} from 'react';
import {fireWordOf} from '@/game/arms/fireWord';
import {stancesOf} from '@/game/arms/cover';
import {ArrowDownToLine,ArrowUpFromLine,MoveUpRight,Ban,Crosshair,Columns4,AlignJustify,ChevronsRight,Ellipsis,Flame,Footprints,Hammer,Sword,Grip,Hand,PawPrint,PencilLine,Shield,Swords,Triangle,Undo2,Users,Wheat,Axe,Pickaxe} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {Unit} from '@/game/types';
import {nerveOf} from '@/game/battle';
import {playerCombatant} from '@/game/playerCombatSelection';
import {formationOf} from '@/game/combatDoctrine';
import type {FormationKind} from '@/game/formations';
import {gunCards} from '@/game/guns';
import {kindName,kindOfUnit,type FieldKind} from '@/game/battleField';
import {AIRCRAFT,craftOf,isAirKind,pickedCraft} from '@/game/air';
import {artOf,TroopIcon} from './troopArt';
import './fightBar.css';
/** Soldiers ashore; in a fight at sea the crews. */
const mineToFight=(g:Engine['game'],u:Unit)=>g.fieldSea?u.team===0&&u.hp>0&&!u.prisoner&&!!u.boat:playerCombatant(u);
type Tile={kind:FieldKind;n:number;on:boolean;health:number;nerve:number};
export type Army={tiles:Tile[];men:number;all:boolean};
/** One side by kinds: people by the head, guns by the piece. `shown` are the kinds that keep their place even when nobody is left of them. */
export function armyNow(engine:Pick<Engine,'game'>,side:0|1,shown:readonly FieldKind[]):Army{
 const g=engine.game,by=new Map<FieldKind,{ids:Set<number>;n:number;sel:number;hp:number;max:number;nerve:number}>();let men=0,sel=0;
 const at=(k:FieldKind)=>{let v=by.get(k);if(!v)by.set(k,v={ids:new Set(),n:0,sel:0,hp:0,max:0,nerve:0});return v;};for(const k of shown)at(k);
 for(const u of g.state.units){if(side?u.team===0||u.hp<=0||u.prisoner||!u.militia:!mineToFight(g,u))continue;const kind=kindOfUnit(g,u);if(!kind)continue;
  const v=at(kind);men++;v.n++;if(u.gunId!==undefined)v.ids.add(u.gunId);else if(g.fieldSea&&u.boat)v.ids.add(u.boat.id);v.hp+=u.hp;v.max+=u.maxHp;v.nerve+=u.rout?0:nerveOf(u);if(u.selected){v.sel++;sel++;}}
 for(const c of craftOf(g)){if((c.team===0)===!!side)continue;const v=at(c.kind);v.n++;v.hp+=c.hp;v.max+=AIRCRAFT[c.kind].hp;v.nerve+=1;if(c.picked)v.sel++;}
 return{men,all:men>0&&sel===men,tiles:[...by].map(([kind,v])=>({kind,n:v.ids.size||v.n,on:v.n>0&&v.sel===v.n,health:v.max?Math.round(v.hp/v.max*20)/20:0,nerve:v.n?Math.round(v.nerve/v.n*10)/10:1}))};
}
/** Held down, it goes on counting. */
export function Step({label,go,children}:{label:string;go:()=>void;children:React.ReactNode}){
 const t=useRef<ReturnType<typeof setTimeout>>(undefined),act=useRef(go);act.current=go;const stop=()=>clearTimeout(t.current);useEffect(()=>stop,[]);
 const again=(ms:number)=>{t.current=setTimeout(()=>{act.current();again(110);},ms);};
 return <button type="button" className="fb-step" aria-label={label} onPointerDown={e=>{if(e.button)return;act.current();again(420);}} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act.current();}}}>{children}</button>;
}
/** The number itself: click it and type. */
export function Count({label,n,set}:{label:string;n:number;set:(n:number)=>void}){
 const [text,setText]=useState<string|null>(null),done=()=>{if(text!==null&&text!==''&&Number(text)!==n)set(Number(text));setText(null);};
 return <input className="fb-count" aria-label={label} inputMode="numeric" value={text??String(n)} onFocus={e=>{setText(String(n));const el=e.target;requestAnimationFrame(()=>el.select());}} onChange={e=>setText(e.target.value.replace(/\D/g,'').slice(0,3))} onBlur={done} onKeyDown={e=>{e.stopPropagation();if(e.key==='Enter')e.currentTarget.blur();}} onKeyUp={e=>e.stopPropagation()}/>;
}
/** The troops of one side. With `change` each has its own plus and minus, and the whole army too. */
export function Troops({army,pick}:{army:Army;pick:(kind?:FieldKind)=>void}){
 return <div className="fb-row" role="group" aria-label="Yours">
  <button type="button" className="fb-troop" aria-pressed={army.all} aria-label={`Everyone, ${army.men}`} title="Everyone" onClick={()=>pick()}><Users size={26}/><b>{army.men}</b></button>
  {army.tiles.map(k=><button key={k.kind} type="button" className={'fb-troop'+(k.nerve<.35?' is-shaken':'')} aria-pressed={k.on} aria-label={`${kindName(k.kind)}, ${k.n}`} title={kindName(k.kind)} onClick={()=>pick(k.kind)}><TroopIcon art={artOf(k.kind)}/><b>{k.n}</b><i style={{transform:`scaleX(${k.health})`}}/></button>)}
 </div>;
}
type Orders={flying:number;picked:number;run:boolean;attack:boolean;back:boolean;guard:boolean;patrol:boolean;drill:boolean;/** villagers are picked too: their card stays */mixed:boolean;shape:string;/** guns among the picked: may they shoot */fire:boolean|null;/** shooters among the picked, and how many wait for the word */shooters:number;held:number;/** on foot, how many are told to keep down; bows, how many told to shoot high */foots:number;down:number;bows:number;high:number;groups:{n:number;count:number;on:boolean}[];saved:boolean};
const SHAPES:[FormationKind,string,typeof Shield][]=[['line','Line · steady',AlignJustify],['wedge','Wedge · hits hardest',Triangle],['shieldWall','Shields · slow',Shield],['phalanx','Phalanx · needs practice',Columns4],['loose','Loose · fast',Grip]];
const dutyOf=(g:Engine['game'],id:number)=>g.state.guardDuties?.find(d=>d.team===0&&d.unitId===id)?.kind;
function ordersNow(engine:Engine):Orders{
 const g=engine.game,shapes=new Set<string>(),sel=new Set<number>();let attack=0,back=0,guard=0,patrol=0,drill=0;
 for(const u of g.state.units)if(u.selected&&mineToFight(g,u)){sel.add(u.id);if(u.assault||u.order==='attack')attack++;if(u.withdraw)back++;if(u.drilling)drill++;const duty=dutyOf(g,u.id);if(duty==='post')guard++;else if(duty==='patrol')patrol++;shapes.add(formationOf(g,u)?.kind??'');}
 const picked=sel.size,cards=g.state.guns&&picked?gunCards(g,g.selectedUnits()):[],groups=engine.soldierGroups().map(q=>({n:q.n,count:q.ids.length,on:q.ids.length===picked&&q.ids.every(i=>sel.has(i))}));
 return{flying:pickedCraft(g).length,picked,groups,saved:groups.some(q=>q.on),run:engine.runOrders,attack:engine.attackMoveArmed||picked>0&&attack>picked/2,back:picked>0&&back===picked,guard:picked>0&&guard===picked,patrol:picked>0&&patrol===picked,drill:picked>0&&drill===picked,mixed:g.selectedUnits().length>picked,shape:shapes.size===1?[...shapes][0]:'',fire:cards.length?cards.some(c=>!c.quiet):null,...fireWordOf(g.state.units.filter(u=>sel.has(u.id))),...stancesOf(g.state.units.filter(u=>sel.has(u.id)))};
}
/** Reads something of the running game a few times a second. */
export function useNow<T>(look:()=>T,ms=150):T|null{
 const [v,setV]=useState<T|null>(null),f=useRef(look);f.current=look;
 useEffect(()=>{const go=()=>{const next=f.current();setV(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};go();const id=setInterval(go,ms);return()=>clearInterval(id);},[ms]);
 return v;
}
/** The army and its orders in one row at the foot of the screen. A troop is picked by its picture, by a box or by a click; what is picked can be told what to do and kept as a group. */
export function FightBar({engine,home=false}:{engine:Engine;/** in the village: only while soldiers are picked, with the orders of quiet days */home?:boolean}){
 const [more,setMore]=useState(false);
 const v=useNow(()=>({army:armyNow(engine,0,[]),orders:ordersNow(engine),fp:!!engine.firstPerson?.active}));
 if(!v||v.fp||!v.army.men||home&&!v.orders.picked&&!v.orders.flying)return null;const {army,orders:o}=v,g=engine.game;
 const pick=(kind?:FieldKind)=>isAirKind(kind)?engine.pickCraft(kind):engine.pickSoldiers(g.state.units.filter((u:Unit)=>mineToFight(g,u)&&(!kind||kindOfUnit(g,u)===kind)).map(u=>u.id));
 const say=(word:string,label:string,on:boolean,Icon:typeof Shield,go:()=>void,cls?:string)=><button key={label} type="button" className={'fb-do'+(cls?' '+cls:'')} aria-pressed={on} aria-label={label} title={label} onClick={go}><Icon size={24}/><small>{word}</small></button>;
 return <div className={'fb'+(home?' fb-home':'')+(more||o.mixed?' is-more':'')} role="toolbar" aria-label="Army">
  {home&&o.picked>0&&<div className="fb-row fb-jobs" role="group" aria-label="Put the arms away and work">{say('Food','Put the arms away and find food',false,Wheat,()=>engine.assignJob('food'))}{say('Logs','Put the arms away and cut logs',false,Axe,()=>engine.assignJob('wood'))}{say('Stone','Put the arms away and quarry stone',false,Pickaxe,()=>engine.assignJob('stone'))}{say('Auto','Put the arms away and do what is needed',false,Hammer,()=>engine.assignJob('auto'))}</div>}
  <Troops army={army} pick={pick}/>
  {(o.picked>0||o.flying>0)&&<div className="fb-row">
   {o.flying>0&&o.picked===0&&<>{say('Attack','Attack',false,Swords,()=>engine.tellCraft('free'),'is-attack')}{say('Return','Come home',false,Undo2,()=>engine.tellCraft('stop'))}</>}
   {o.picked>0&&<>
    {say('Attack','Attack',o.attack,Swords,()=>engine.attack(),'is-attack')}{say('Stop','Stop',false,Hand,()=>engine.halt())}{say('Retreat','Fall back',o.back,Undo2,()=>engine.fallBack())}
    {o.shooters>0&&<><span className="fb-gap"/>{say('Hold fire',o.held?'Shoot as they like again':'Wait for your word to fire',o.held>o.shooters/2,Ban,()=>engine.fireWord(o.held>o.shooters/2?'free':'hold'))}{o.held>0&&say('Fire!','One volley together',false,Crosshair,()=>engine.fireWord('fire'),'is-attack')}</>}
    {!g.fieldSea&&o.foots>0&&(o.down>o.foots/2?say('Get up','On their feet, or as they see fit',false,ArrowUpFromLine,()=>engine.fireWord('up')):say('Get down','Kneel or lie down: harder to hit',false,ArrowDownToLine,()=>engine.fireWord('down')))}
    {o.bows>0&&say('Shoot high','Over friends and cover, farther, at a crowd',o.high>o.bows/2,MoveUpRight,()=>engine.fireWord(o.high>o.bows/2?'flat':'high'))}
    {home&&<><span className="fb-gap"/>{say('Guard','Guard this spot',o.guard,Shield,()=>engine.soldierOrder('guard'))}{say('Patrol','Walk a loop round this spot',o.patrol,Footprints,()=>engine.soldierOrder('patrol'))}{say('Drill','Train until told to stop',o.drill,Sword,()=>engine.soldierOrder('drill'))}{say('Hunt','Hunt with their weapons and bring the meat home',false,PawPrint,()=>engine.assignJob('hunt'))}</>}
    {!g.fieldSea&&<><span className="fb-gap"/>{say('Draw line','Draw line: drag where they shall stand',engine.lineArmed,PencilLine,()=>engine.toggleUnfold())}<select className="fb-shape" aria-label="Formation" value={o.shape??''} onChange={ev=>{const k=SHAPES.find(([k])=>k===ev.target.value)?.[0];if(k)engine.formUp(k);ev.target.blur();}}><option value="" disabled>Formation</option>{SHAPES.map(([k,label])=><option key={k} value={k}>{label.split(' ·')[0]}</option>)}</select></>}{home&&say('More','Everything else',more,Ellipsis,()=>setMore(m=>!m))}</>}
  </div>}
 </div>;
}
