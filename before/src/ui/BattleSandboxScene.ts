import {inFight,type Match} from '../game/combatArena';
import {FIGHT_COLOURS,FightMarks} from './fightMarks';
import type {Unit} from '../game/types';
import {WorldView} from '../scene/world';
import {battleColours} from '../scene/peopleAdapter';
import {fieldPainter} from './BattleSandboxField';

type Point={x:number;z:number};
/** What the sandbox needs of a picture: the game's own scene, or the flat one where 3D will not start. */
export type FieldView={flat:boolean;load(m:Match):void;draw(m:Match,dt:number):void;ground(px:number,py:number):Point|null;show(u:Unit):{x:number;y:number};/** what the eye is on, and from how far */eye():{x:number;z:number;dist:number};zoom(factor:number):void;pan(x:number,z:number):void;resize():void;dispose():void};
/** Share of the height not covered by the bars at top and bottom. */
const CLEAR=.62;

/** The same people, ground and light as a village, without a village: no saves, no engine, no economy. */
function realScene(canvas:HTMLCanvasElement,over:HTMLCanvasElement):FieldView{
 const view=new WorldView(canvas),marks=new FightMarks(over,(x,y,z)=>view.project(x,y,z));let own=false,shown:Match|undefined;
 view.resize();view.yaw=0;view.pitch=.92;
 function frame(m:Match,ease:number){
  if(own)return;
  const live=[...m.a,...m.b].filter(inFight),list=live.length?live:[...m.a,...m.b];
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const u of list){x0=Math.min(x0,u.x);x1=Math.max(x1,u.x);z0=Math.min(z0,u.z);z1=Math.max(z1,u.z);}
  const aspect=(canvas.clientWidth||16)/(canvas.clientHeight||9),tall=2*Math.tan(19*Math.PI/180);
  const far=Math.min(90,Math.max(24,(x1-x0+7)/(tall*aspect*(m.steps?1:.52)),(z1-z0+9)*Math.sin(view.pitch)/tall/CLEAR));
  const to=(a:number,b:number)=>a+(b-a)*ease;
  view.look.set(to(view.look.x,(x0+x1)/2),to(view.look.y,m.g.height((x0+x1)/2,(z0+z1)/2)+.5),to(view.look.z,(z0+z1)/2+far*.035));
  view.dist=to(view.dist,far);
 }
 return {flat:false,
  load(m){battleColours.set(m.g,{0:'#2f7fe0',2:'#d2392a'});if(shown?.g!==m.g)view.rebuild(m.g);shown=m;own=false;frame(m,1);view.resize();view.updateCamera(0);},
  draw(m,dt){frame(m,1-Math.exp(-dt*1.6));view.updateCamera(dt);view.sync(m.g,dt);view.render(true);
   marks.draw([...m.a,...m.b],m.g.state.projectiles,m.g.state.time,u=>u.team===2||m.b.includes(u)?FIGHT_COLOURS.foe:FIGHT_COLOURS.own,true);},
  ground(px,py){const p=view.groundAt(px,py);return p&&{x:p.x,z:p.z};},
  show(u){return view.project(u.x,u.y+.8,u.z);},
  eye:()=>({x:view.look.x,z:view.look.z,dist:view.dist}),
  zoom(f){own=true;view.zoomMap(f);},pan(x,z){if(x||z)own=true;view.pan.x=x;view.pan.z=z;},
  resize(){view.resize();},dispose(){view.dispose();}};
}
function flatScene(canvas:HTMLCanvasElement):FieldView{
 const {paint,at,show}=fieldPainter(canvas);
 return {flat:true,load:paint,draw:paint,ground:at,show:u=>show(u.x,u.z),eye:()=>({x:0,z:0,dist:40}),zoom(){},pan(){},resize(){},dispose(){}};
}
/** A canvas that failed to give WebGL cannot give 2D later, so a failure asks for a fresh one. */
export function openField(canvas:HTMLCanvasElement,over:HTMLCanvasElement,flat:boolean):FieldView{return flat?flatScene(canvas):realScene(canvas,over);}
