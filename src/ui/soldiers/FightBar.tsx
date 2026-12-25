import {useEffect,useState} from 'react';
import {AlignJustify,Flame,ChevronsRight,Grip,Hand,Shield,Swords,Triangle,Undo2,Users} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {UNITS} from '@/game/constants';
import {nerveOf} from '@/game/battle';
import {gunCards} from '@/game/guns';
import {AIRCRAFT,craftOf,type AirKind} from '@/game/air';
import {playerCombatant} from '@/game/playerCombatSelection';
import {formationOf} from '@/game/combatDoctrine';
import type {FormationKind} from '@/game/formations';
import {artOf,TroopIcon} from './troopArt';
import './fightBar.css';
type Kind={type:string;n:number;on:boolean;health:number;nerve:number};
type View={kinds:Kind[];/** balloons and planes */air:{type:AirKind;n:number;on:boolean;health:number}[];flying:number;free:boolean;army:number;picked:number;all:boolean;run:boolean;attack:boolean;back:boolean;shape:string;/** guns among the picked: may they shoot */fire:boolean|null};
const SHAPES:[FormationKind,string,typeof Shield][]=[['line','Line · steady',AlignJustify],['wedge','Wedge · hits hardest',Triangle],['shieldWall','Shield wall · slow',Shield],['loose','Open order · fast',Grip]];
function read(engine:Engine):View{
 const g=engine.game,by=new Map<string,{n:number;sel:number;hp:number;max:number;nerve:number}>(),shapes=new Set<string>();let army=0,picked=0,attack=0,back=0;
 for(const u of g.state.units){if(!playerCombatant(u))continue;army++;const k=by.get(u.type)??{n:0,sel:0,hp:0,max:0,nerve:0};by.set(u.type,k);k.n++;k.hp+=u.hp;k.max+=u.maxHp;k.nerve+=u.rout?0:nerveOf(u);
  if(u.selected){picked++;k.sel++;if(u.assault||u.order==='attack')attack++;if(u.withdraw)back++;shapes.add(formationOf(g,u)?.kind??'');}}
 const cards=g.state.guns&&picked?gunCards(g,g.selectedUnits()):[];
 const fly=new Map<AirKind,{n:number;on:number;hp:number}>();let flying=0,free=0;for(const c of craftOf(g,0)){const k=fly.get(c.kind)??{n:0,on:0,hp:0};fly.set(c.kind,k);k.n++;k.hp+=c.hp/AIRCRAFT[c.kind].hp;if(c.picked){k.on++;flying++;if(c.free||c.mark)free++;}}
 return{army,picked,flying,free:flying>0&&free===flying,air:[...fly].map(([type,k])=>({type,n:k.n,on:k.on===k.n,health:Math.round(k.hp/k.n*20)/20})),fire:cards.length?cards.some(c=>!c.quiet):null,all:army>0&&picked===army,run:engine.runOrders,attack:engine.attackMoveArmed||picked>0&&attack>picked/2,back:picked>0&&back===picked,shape:shapes.size===1?[...shapes][0]:'',
  kinds:[...by].map(([type,k])=>({type,n:k.n,on:k.sel===k.n,health:Math.round(k.hp/k.max*20)/20,nerve:Math.round(k.nerve/k.n*10)/10}))};
}
/** The army and its orders in one row at the foot of the screen. A troop is picked by its picture; what is picked can be told what to do. */
export function FightBar({engine}:{engine:Engine}){
 const [v,setV]=useState<View|null>(null);
 useEffect(()=>{const look=()=>{const next=read(engine);setV(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};look();const id=setInterval(look,150);return()=>clearInterval(id);},[engine]);
 if(!v||!v.army&&!v.air.length||engine.firstPerson?.active)return null;
 const pick=(type?:string)=>engine.pickSoldiers(engine.game.state.units.filter(u=>playerCombatant(u)&&(!type||u.type===type)).map(u=>u.id));
 const say=(label:string,on:boolean,Icon:typeof Shield,go:()=>void,cls?:string)=><button key={label} type="button" className={'fb-do'+(cls?' '+cls:'')} aria-pressed={on} aria-label={label} title={label} onClick={go}><Icon size={27}/></button>;
 return <div className="fb" role="toolbar" aria-label="Army">
  <div className="fb-row">
   <button type="button" className="fb-troop" aria-pressed={v.all} aria-label={`Everyone, ${v.army}`} title="Everyone" onClick={()=>pick()}><Users size={27}/><b>{v.army}</b></button>
   {v.kinds.map(k=><button key={k.type} type="button" className={'fb-troop'+(k.nerve<.35?' is-shaken':'')} aria-pressed={k.on} aria-label={`${UNITS[k.type as keyof typeof UNITS].name}, ${k.n}`} title={UNITS[k.type as keyof typeof UNITS].name} onClick={()=>pick(k.type)}><TroopIcon art={artOf(k.type)}/><b>{k.n}</b><i style={{transform:`scaleX(${k.health})`}}/></button>)}
   {v.air.map(k=><button key={k.type} type="button" className="fb-troop" aria-pressed={k.on} aria-label={`${AIRCRAFT[k.type].name}, ${k.n}`} title={AIRCRAFT[k.type].name} onClick={()=>engine.pickCraft(k.type)}><TroopIcon art={artOf(k.type)}/><b>{k.n}</b><i style={{transform:`scaleX(${k.health})`}}/></button>)}
  </div>
  {v.flying>0&&v.picked===0&&<div className="fb-row">{say('Attack',v.free,Swords,()=>engine.tellCraft('free'),'is-attack')}{say('Come home',false,Undo2,()=>engine.tellCraft('stop'))}</div>}
  {v.picked>0&&<div className="fb-row">
   {say('Attack',v.attack,Swords,()=>engine.attack(),'is-attack')}{say('Stop',false,Hand,()=>engine.halt())}{say('Run',v.run,ChevronsRight,()=>engine.toggleRun())}{say('Fall back',v.back,Undo2,()=>engine.fallBack())}
   {v.fire!==null&&say(v.fire?'Guns: hold fire':'Guns: fire',v.fire,Flame,()=>void engine.dispatch({kind:'guns',unitIds:engine.game.selectedUnits().filter(u=>u.gunId!==undefined).map(u=>u.id),order:v.fire?'hold':'free'}).then(()=>engine.pushHud()))}
   <span className="fb-gap"/>
   {SHAPES.map(([k,label,I])=>say(label,v.shape===k,I,()=>engine.formUp(k)))}
  </div>}
 </div>;
}
