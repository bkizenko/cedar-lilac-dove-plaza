import {inFight,type Match} from '../game/combatArena';
import {moments} from '../game/strike';
import type {Unit} from '../game/types';
import {WorldView} from '../scene/world';
import {battleColours} from '../scene/peopleAdapter';
import {fieldPainter} from './BattleSandboxField';

type Point={x:number;z:number};
/** What the sandbox needs of a picture: the game's own scene, or the flat one where 3D will not start. */
export type FieldView={flat:boolean;load(m:Match):void;draw(m:Match,dt:number):void;ground(px:number,py:number):Point|null;show(u:Unit):{x:number;y:number};zoom(factor:number):void;pan(x:number,z:number):void;resize():void;dispose():void};
/** Share of the height not covered by the bars at top and bottom. */
const CLEAR=.62;
export const SIDE_COLOURS=['#4aa3ff','#ff4b38'] as const;

/** What a fight needs over the picture: whose man, how hurt, where the shots go, where someone fell. Drawn once, over whatever scene there is. */
function marks(over:HTMLCanvasElement,at:(x:number,y:number,z:number)=>{x:number;y:number;behind?:boolean}){
 const c=over.getContext('2d')!;
 return (m:Match)=>{
  const k=Math.min(devicePixelRatio||1,2),w=Math.round(over.clientWidth*k),h=Math.round(over.clientHeight*k),now=m.g.state.time;
  if(over.width!==w||over.height!==h){over.width=w;over.height=h;}
  c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,w,h);
  [m.a,m.b].forEach((units,side)=>{for(const u of units){
   const foot=at(u.x,u.y+.05,u.z);if(foot.behind)continue;
   const metre=Math.max(4,Math.abs(at(u.x+1,u.y+.05,u.z).x-foot.x)),event=moments.get(u),since=event?now-event.hurtAt:1e9,colour=SIDE_COLOURS[side];
   if(u.hp<=0||u.prisoner){ // fallen, or hands up: out of it, but still seen
    c.globalAlpha=.55;c.fillStyle='#2b1d14';c.beginPath();c.ellipse(foot.x,foot.y,metre*.8,metre*.3,.4,0,7);c.fill();c.fillStyle=colour;c.fillRect(foot.x-metre*.3,foot.y-metre*.12,metre*.6,metre*.2);c.globalAlpha=1;continue;
   }
   const busy=since<4||event&&now-event.blowAt<4;
   c.globalAlpha=u.rout?.35:1;c.strokeStyle=colour;c.lineWidth=Math.max(1.5,metre*.11)*(u.selected&&!u.rout?1.5:1);
   c.beginPath();c.ellipse(foot.x,foot.y,metre*(u.r+.35),metre*(u.r+.35)*.62,0,0,7);c.stroke();
   if(since<.45){const p=since/.45;c.globalAlpha=.5*(1-p);c.fillStyle='#d9c59a';c.beginPath();c.ellipse(foot.x,foot.y-metre*.3,metre*(.4+p*.8),metre*(.3+p*.5),0,0,7);c.fill();c.globalAlpha=1;}
   if((busy||u.selected&&u.hp<u.maxHp)&&!u.rout){
    const head=at(u.x,u.y+2.3,u.z),bar=Math.max(12,metre*1.1);
    c.fillStyle='#120d08cc';c.fillRect(head.x-bar/2-1,head.y-3,bar+2,5);c.fillStyle=colour;c.fillRect(head.x-bar/2,head.y-2,bar*Math.max(0,u.hp/u.maxHp),3);
   }
  }});
  c.globalAlpha=1;c.lineCap='round';
  for(const p of m.g.state.projectiles){
   const dx=p.tx-p.x,dz=p.tz-p.z,d=Math.hypot(dx,dz)||1,a=at(p.x,p.y,p.z),b=at(p.x-dx/d*2.6,p.y,p.z-dz/d*2.6);
   c.strokeStyle='#fff6d8';c.lineWidth=2;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
  }
 };
}

/** The same people, ground and light as a village, without a village: no saves, no engine, no economy. */
function realScene(canvas:HTMLCanvasElement,over:HTMLCanvasElement):FieldView{
 const view=new WorldView(canvas),paint=marks(over,(x,y,z)=>view.project(x,y,z));let own=false,shown:Match|undefined;
 view.resize();view.yaw=0;view.pitch=.92;
 function frame(m:Match,ease:number){
  if(own)return;
  const live=[...m.a,...m.b].filter(inFight),list=live.length?live:[...m.a,...m.b];
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const u of list){x0=Math.min(x0,u.x);x1=Math.max(x1,u.x);z0=Math.min(z0,u.z);z1=Math.max(z1,u.z);}
  const aspect=(canvas.clientWidth||16)/(canvas.clientHeight||9),tall=2*Math.tan(19*Math.PI/180);
  const far=Math.min(90,Math.max(24,(x1-x0+7)/(tall*aspect),(z1-z0+9)*Math.sin(view.pitch)/tall/CLEAR));
  const to=(a:number,b:number)=>a+(b-a)*ease;
  view.look.set(to(view.look.x,(x0+x1)/2),to(view.look.y,m.g.height((x0+x1)/2,(z0+z1)/2)+.5),to(view.look.z,(z0+z1)/2+far*.035));
  view.dist=to(view.dist,far);
 }
 return {flat:false,
  load(m){battleColours.set(m.g,{0:'#2f7fe0',2:'#d2392a'});if(shown?.g!==m.g)view.rebuild(m.g);shown=m;own=false;frame(m,1);view.resize();view.updateCamera(0);},
  draw(m,dt){frame(m,1-Math.exp(-dt*1.6));view.updateCamera(dt);view.sync(m.g,dt);view.render(true);paint(m);},
  ground(px,py){const p=view.groundAt(px,py);return p&&{x:p.x,z:p.z};},
  show(u){return view.project(u.x,u.y+.8,u.z);},
  zoom(f){own=true;view.zoomMap(f);},pan(x,z){if(x||z)own=true;view.pan.x=x;view.pan.z=z;},
  resize(){view.resize();},dispose(){view.dispose();}};
}
function flatScene(canvas:HTMLCanvasElement):FieldView{
 const {paint,at,show}=fieldPainter(canvas);
 return {flat:true,load:paint,draw:paint,ground:at,show:u=>show(u.x,u.z),zoom(){},pan(){},resize(){},dispose(){}};
}
/** A canvas that failed to give WebGL cannot give 2D later, so a failure asks for a fresh one. */
export function openField(canvas:HTMLCanvasElement,over:HTMLCanvasElement,flat:boolean):FieldView{return flat?flatScene(canvas):realScene(canvas,over);}
