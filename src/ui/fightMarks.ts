import type {Unit} from '../game/types';
/** What a fight needs over the picture, in the village and on the test field alike: whose man, how hurt, where the shots go.
 * Drawn on a plain canvas over whatever scene there is. Everything is read from the bodies themselves, so it works wherever the fight is reckoned. */
export type Spot={x:number;y:number;behind?:boolean};
export type Project=(x:number,y:number,z:number)=>Spot;
export const FIGHT_COLOURS={own:'#4aa3ff',foe:'#ff4b38',other:'#f0c14b'} as const;
/** Seconds a man keeps his bar and ring after the last blow, and how long the dust of one hangs. */
const LINGER=4,DUST=.45;
type Seen={hp:number;hurtAt:number;busyAt:number;at:number};

export class FightMarks{
 private seen=new Map<number,Seen>();private swept=0;private ctx:CanvasRenderingContext2D;private canvas:HTMLCanvasElement;private at:Project;
 constructor(canvas:HTMLCanvasElement,at:Project){this.canvas=canvas;this.at=at;this.ctx=canvas.getContext('2d')!;}
 /** `always`: ring every man, in or out of the fight. Returns how many were marked. */
 draw(units:readonly Unit[],shots:readonly {x:number;y:number;z:number;tx:number;tz:number}[],now:number,colourOf:(u:Unit)=>string|null,always:boolean|((u:Unit)=>boolean)=false):number{
  const {canvas,ctx:c,at}=this,k=Math.min(devicePixelRatio||1,2),W=canvas.clientWidth,H=canvas.clientHeight,w=Math.round(W*k),h=Math.round(H*k);let n=0;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,W,H);
  for(const u of units){
   let s=this.seen.get(u.id);if(!s||now<s.at){s={hp:u.hp,hurtAt:-1e9,busyAt:-1e9,at:now};this.seen.set(u.id,s);}
   if(u.hp<s.hp-.5)s.hurtAt=s.busyAt=now;s.hp=u.hp;s.at=now;
   const t=u.target;if(u.order==='attack'&&t?.kind==='unit'&&Math.hypot(t.x-u.x,t.z-u.z)<=u.range+1.5)s.busyAt=now;
   const down=u.hp<=0||!!u.prisoner,busy=now-s.busyAt<LINGER;if(!(typeof always==='function'?!down&&always(u):always)&&(down||!busy&&!(u.selected&&u.hp<u.maxHp)))continue;
   const colour=colourOf(u);if(!colour)continue;
   const foot=at(u.x,u.y+.05,u.z);if(foot.behind||foot.x<-60||foot.x>W+60||foot.y<-60||foot.y>H+60)continue;n++;
   const metre=Math.max(3,Math.hypot(at(u.x+1,u.y+.05,u.z).x-foot.x,at(u.x+1,u.y+.05,u.z).y-foot.y)),since=now-s.hurtAt;
   if(down){ // fallen, or hands up: out of it, but still seen
    c.globalAlpha=.55;c.fillStyle='#2b1d14';c.beginPath();c.ellipse(foot.x,foot.y,metre*.8,metre*.3,.4,0,7);c.fill();c.fillStyle=colour;c.fillRect(foot.x-metre*.3,foot.y-metre*.12,metre*.6,metre*.2);c.globalAlpha=1;continue;
   }
   if(metre>55){c.globalAlpha=1;continue;} // eye to eye: the clothes tell, and rings would cover the view
   c.globalAlpha=u.rout?.35:1;c.strokeStyle=colour;c.lineWidth=Math.max(1.5,metre*.11)*(u.selected&&!u.rout?1.5:1);
   c.beginPath();c.ellipse(foot.x,foot.y,metre*(u.r+.35),metre*(u.r+.35)*.62,0,0,7);c.stroke();
   if(since>=0&&since<DUST){const p=since/DUST;c.globalAlpha=.5*(1-p);c.fillStyle='#d9c59a';c.beginPath();c.ellipse(foot.x,foot.y-metre*.3,metre*(.4+p*.8),metre*(.3+p*.5),0,0,7);c.fill();}
   c.globalAlpha=1;
   if((busy||u.selected&&u.hp<u.maxHp)&&!u.rout){
    const head=at(u.x,u.y+2.3,u.z),bar=Math.max(12,metre*1.1);
    c.fillStyle='#120d08cc';c.fillRect(head.x-bar/2-1,head.y-3,bar+2,5);c.fillStyle=colour;c.fillRect(head.x-bar/2,head.y-2,bar*Math.max(0,Math.min(1,u.hp/u.maxHp)),3);
   }
  }
  c.lineCap='round';c.strokeStyle='#fff6d8';c.lineWidth=2;
  for(const p of shots){
   const dx=p.tx-p.x,dz=p.tz-p.z,d=Math.hypot(dx,dz)||1,a=at(p.x,p.y,p.z),b=at(p.x-dx/d*2.6,p.y,p.z-dz/d*2.6);if(a.behind||b.behind)continue;
   c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
  }
  if(now-this.swept>20||now<this.swept){this.swept=now;for(const [id,s] of this.seen)if(now-s.at>10||s.at>now)this.seen.delete(id);}
  return n;
 }
 clear(){this.ctx.setTransform(1,0,0,1,0,0);this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);}
}
