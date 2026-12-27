/** The world moves in steps, five to thirty of them a second; the screen shows sixty pictures. Between two steps people and animals are drawn on their way from where they were shown to where they now are, so they walk
 * instead of hopping. The world itself is never changed: the places are lent for the drawing and handed back at once. */
export const GLIDE_RULES=Object.freeze({/** further than this in one step is a jump (a rescue, a landing, a loaded village), not a walk */jumpMetres:9,/** the longest a step is waited for */longestMs:400});
type Moving={x:number;y:number;z:number;facing:number;stride?:number};
type Path={at:number;ax:number;ay:number;az:number;af:number;as:number;bx:number;by:number;bz:number;bf:number;bs:number;turn:number};
type State={units:Moving[];wildlife?:Moving[];livestock?:Moving[];boats?:Moving[]};
/** All that moves of itself: with the boats left out their crews glided and the hulls hopped under them. */
const lists=(s:State):Moving[][]=>[s.units,s.wildlife??[],s.livestock??[],s.boats??[]];
const round=(a:number)=>a-Math.PI*2*Math.round(a/(Math.PI*2));
export class Glide{
 private paths=new WeakMap<object,Path>();private state:object|null=null;private step=0;private last=0;private every=0;private lent:number[]=[];
 private along(now:number){return this.every>0?Math.min(1,Math.max(0,(now-this.last)/this.every)):1;}
 /** One or more steps were finished just now. */
 note(state:State,now:number){
  const fresh=this.state!==state,k=this.along(now),gap=now-this.last;this.state=state;this.step++;
  for(const list of lists(state))for(const u of list){
   let p=fresh?undefined:this.paths.get(u);const s=u.stride??0;
   if(!p||p.at!==this.step-1||Math.hypot(u.x-p.bx,u.z-p.bz)>GLIDE_RULES.jumpMetres){
    if(!p){p={at:0,ax:0,ay:0,az:0,af:0,as:0,bx:0,by:0,bz:0,bf:0,bs:0,turn:0};this.paths.set(u,p);}
    p.ax=u.x;p.ay=u.y;p.az=u.z;p.af=u.facing;p.as=s;
   }else{p.ax+=(p.bx-p.ax)*k;p.ay+=(p.by-p.ay)*k;p.az+=(p.bz-p.az)*k;p.af+=p.turn*k;p.as=s<p.bs?s:p.as+(p.bs-p.as)*k;}
   p.at=this.step;p.bx=u.x;p.by=u.y;p.bz=u.z;p.bf=u.facing;p.bs=s;p.turn=round(p.bf-p.af);
  }
  this.every=fresh||gap>GLIDE_RULES.longestMs*2?0:Math.min(GLIDE_RULES.longestMs,this.every?this.every+(gap-this.every)*.3:gap);this.last=now;
 }
 /** Draw with everybody on their way. */
 show(state:State,now:number,draw:()=>void,/** already where they belong: the one the player walks */except?:object){
  const k=this.along(now),held=this.lent;if(this.state!==state){draw();return;}
  // Also when they have arrived: in the middle of an open step some have moved on already and others have not.
  const people=lists(state).flat(),all=people.length;held.length=all*5;
  const lend=(u:Moving,o:number)=>{held[o]=u.x;held[o+1]=u.y;held[o+2]=u.z;held[o+3]=u.facing;held[o+4]=u.stride??NaN;const p=this.paths.get(u);if(!p||p.at!==this.step||u===except)return;
   u.x=p.ax+(p.bx-p.ax)*k;u.y=p.ay+(p.by-p.ay)*k;u.z=p.az+(p.bz-p.az)*k;u.facing=k>=1?p.bf:p.af+p.turn*k;if(u.stride!==undefined)u.stride=p.as+(p.bs-p.as)*k;};
  const back=(u:Moving,o:number)=>{u.x=held[o];u.y=held[o+1];u.z=held[o+2];u.facing=held[o+3];if(u.stride!==undefined)u.stride=held[o+4];};
  let i=0;
  try{for(;i<all;i++)lend(people[i],i*5);draw();}finally{for(let j=0;j<i;j++)back(people[j],j*5);}
 }
}
