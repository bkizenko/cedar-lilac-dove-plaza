import type {Match} from '../game/combatArena';
import type {Unit} from '../game/types';
import {moments} from '../game/strike';
import {mulberry32} from '../game/rng';

type Brush=CanvasRenderingContext2D;
const ink='#342719',steel='#eee7cc',wood='#80512e';
const teamColor=(team:number)=>team===2?'#c8452f':'#ffd27b';
function oval(c:Brush,x:number,y:number,w:number,h:number,color:string){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
}
function stroke(c:Brush,color:string,size:number,x:number,y:number,X:number,Y:number){
 c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}

// Top-down figures. The forward axis points along the fighter's live facing.
function fighter(c:Brush,u:Unit,time:number){
 const event=moments.get(u);
 const hit=event&&time-event.hurtAt<.2;
 const swing=event?Math.max(0,1-(time-event.blowAt)/.3):0;
 const cloth=hit?'#fff7de':teamColor(u.team);
 const mounted=u.type==='cavalry',gun=u.type==='fieldGun';
 c.save();
 c.translate(u.x,u.z);
 if(u.hp<=0||u.prisoner){
  stroke(c,'#43362299',.14,-.29,-.29,.29,.29);
  stroke(c,'#43362299',.14,-.29,.29,.29,-.29);c.restore();return;
 }
 if(u.rout)c.globalAlpha=.48;
 oval(c,.15,.23,mounted?1:.67,.62,'#22190765');
 c.rotate(Math.PI/2-u.facing);
 c.lineCap='round';
 if(mounted){
  oval(c,0,0,1.23,.52,ink);oval(c,0,0,1.1,.41,wood);
  oval(c,1,0,.48,.27,ink);oval(c,1.05,0,.36,.18,'#b08155');
 }
 if(gun){
  for(const y of [-.52,.52])stroke(c,ink,.28,-.24,y,.6,y);
  stroke(c,ink,.57,-.12,0,1.64,0);stroke(c,'#867969',.32,.12,0,1.46,0);
  c.translate(-.56,0);
 }
 const stride=Math.hypot(u.vx,u.vz)>.2?.19*Math.sin(time*14+u.id):0;
 oval(c,stride,.24,.39,.18,ink);oval(c,-stride,-.24,.39,.18,ink);
 oval(c,0,0,.47,.69,ink);oval(c,0,0,.37,.58,cloth);
 c.save();c.translate(.35*swing,0);
 if(u.type==='archer'){
  c.beginPath();c.arc(.26,0,.72,-1.35,1.35);c.strokeStyle=ink;c.lineWidth=.14;c.stroke();
  stroke(c,steel,.065,.42,-.72,.42,.72);
 }else if(!gun){
  const sword=u.type==='swordsman',rifle=u.type==='arquebusier'||u.type==='rifleman';
  const reach=sword?1.2:rifle?1.46:u.type==='pikeman'?2.65:1.95;
  stroke(c,ink,rifle||sword?.28:.18,-.36,.45,reach,.34);
  stroke(c,rifle?wood:steel,rifle||sword?.13:.09,rifle?-.2:.35,.4,reach,.34);
  if(!rifle&&!sword){
   c.fillStyle=steel;c.beginPath();c.moveTo(reach+.19,.34);c.lineTo(reach-.18,.19);c.lineTo(reach-.18,.49);c.fill();
  }
  if(u.type==='hoplite'||sword){
   oval(c,.35,-.42,.28,.53,ink);oval(c,.37,-.42,.17,.43,cloth);
  }
 }
 c.restore();
 oval(c,0,0,.34,.34,ink);oval(c,.02,-.03,.26,.26,'#b5a286');oval(c,-.055,-.1,.14,.12,steel);
 c.restore();
 if(u.hp<u.maxHp&&!u.rout){
  c.fillStyle=ink;c.fillRect(u.x-.58,u.z-.98,1.16,.17);
  c.fillStyle=cloth;c.fillRect(u.x-.55,u.z-.95,1.1*u.hp/u.maxHp,.11);
 }
}

// Cache the ground separately. No animation frames are needed while choosing sides.
export function fieldPainter(canvas:HTMLCanvasElement){
 const ctx=canvas.getContext('2d')!;
 const ground=document.createElement('canvas');
 const bg=ground.getContext('2d')!;
 let scale=0,previous:Match|undefined;
 const paint=(m:Match)=>{
  const dpr=Math.min(devicePixelRatio,2);
  const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
  if(!w||!h)return;
  if(m!==previous||canvas.width!==w||canvas.height!==h){
   previous=m;canvas.width=ground.width=w;canvas.height=ground.height=h;
   const units=[...m.a,...m.b];
   const width=Math.max(22,...units.map(u=>Math.abs(u.x)+4));
   const height=Math.max(10,...units.map(u=>Math.abs(u.z)+3));
   scale=Math.min(w/(2*width),h/(2*height));
   const rand=mulberry32(912);
   const shade=bg.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)*.54);
   shade.addColorStop(0,'#a8a069');shade.addColorStop(.66,'#898852');shade.addColorStop(1,'#575b37');
   bg.fillStyle=shade;bg.fillRect(0,0,w,h);
   for(let i=0;i<4200;i++){
    const x=rand()*w,y=rand()*h,r=rand()*scale;
    oval(bg,x,y,r*1.7,r,rand()>.5?'#342a1008':'#fff1bc0b');
    stroke(bg,'#302f1e35',dpr,x,y,x+r*.1,y-r*.23);
   }
   bg.save();bg.translate(w/2,h/2);bg.scale(scale,scale);
   // Five-metre intervals, fixed to the centre of the field.
   const X=w/scale/2,Y=h/scale/2;
   for(let i=-Math.floor(X/5);i<=X/5;i++)stroke(bg,'#fff1be22',1/scale,i*5,-Y,i*5,Y);
   for(let i=-Math.floor(Y/5);i<=Y/5;i++)stroke(bg,'#fff1be22',1/scale,-X,i*5,X,i*5);
   bg.setLineDash([.42,.48]);stroke(bg,'#fff1be77',.09,0,-Y,0,Y);bg.restore();
   bg.fillStyle='#fff3d6';bg.font='600 '+13*dpr+'px system-ui';bg.textAlign='center';
   const x=w/2,y=h-15*dpr;
   stroke(bg,'#fff3d6',dpr,x-scale*2.5,y,x+scale*2.5,y);
   for(const end of [x-scale*2.5,x+scale*2.5])stroke(bg,'#fff3d6',dpr,end,y-4*dpr,end,y+4*dpr);
   bg.fillText('5 m',x,y-6*dpr);
  }
  ctx.drawImage(ground,0,0);
  ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);
  const s=m.g.state;
  for(const units of [m.a,m.b])for(const u of units)fighter(ctx,u,s.time);
  for(const p of s.projectiles){
   const angle=Math.atan2(p.tz-p.z,p.tx-p.x);
   stroke(ctx,ink,.16,p.x,p.z,p.x-Math.cos(angle),p.z-Math.sin(angle));
   oval(ctx,p.x,p.z,.16,.16,steel);
  }
  ctx.restore();
 };
 const at=(px:number,py:number)=>{const k=canvas.width/(canvas.clientWidth||1);return {x:(px*k-canvas.width/2)/scale,z:(py*k-canvas.height/2)/scale};};
 const show=(x:number,z:number)=>{const k=canvas.width/(canvas.clientWidth||1);return {x:(x*scale+canvas.width/2)/k,y:(z*scale+canvas.height/2)/k};};
 return {paint,at,show};
}
