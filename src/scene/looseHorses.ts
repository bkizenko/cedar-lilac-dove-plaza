/** Horses that lost their rider. Whoever falls from the saddle leaves a horse behind: some go down with the rider, the others run from the noise and stop when it is far. Only shown; the simulation has the rider and the mount as one. */
export type Mounted={id:number;x:number;y:number;z:number;facing:number;scale:number;species:string;cloth:string;vx:number;vz:number};
export type Loose=Mounted&{at:number;down:boolean;run:number};
export const LOOSE={max:60,seconds:75,runSeconds:14,speed:6.5} as const;
export class LooseHorses{
 readonly list:Loose[]=[];private seen=new Map<number,Mounted>();private time=-1;
 /** `riders` are all living riders of this frame; `fell` says who of the missing was struck down. */
 step(riders:readonly Mounted[],time:number,fell:(id:number)=>{x:number;z:number}|true|null,stand:(x:number,z:number)=>number|null){
  const dt=this.time<0?0:time-this.time;this.time=time;if(dt<-.5||dt>5){this.list.length=0;this.seen.clear();}
  const now=new Map(riders.map(r=>[r.id,r]));
  for(const [id,r] of this.seen)if(!now.has(id)){const by=fell(id);if(!by)continue;const h=Math.imul(id,2654435761)>>>0,turn=((h>>>8)%100/100-.5)*1.4;if(this.list.length>=LOOSE.max)this.list.shift();
   this.list.push({...r,at:time,down:h%100<42,run:LOOSE.speed*(.8+(h>>>16)%40/100),facing:by===true?r.facing+Math.PI*(.6+turn*.4):Math.atan2(-by.x,-by.z)+turn});}
  this.seen=now;
  for(let i=this.list.length-1;i>=0;i--){const l=this.list[i],age=time-l.at;if(age>LOOSE.seconds&&(!l.down||age>LOOSE.seconds*3)){this.list.splice(i,1);continue;}
   const v=l.down||age>LOOSE.runSeconds?0:l.run*Math.min(1,.3+age,(LOOSE.runSeconds-age)/3);l.vx=Math.sin(l.facing)*v;l.vz=Math.cos(l.facing)*v;if(v<=0||!(dt>0))continue;
   const x=l.x+l.vx*dt,z=l.z+l.vz*dt,y=stand(x,z);if(y===null){l.facing+=1.9*dt+.25;l.vx=l.vz=0;}else{l.x=x;l.z=z;l.y=y;}}
 }
}
