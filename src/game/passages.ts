import type {Game} from './sim';
type Point={x:number;z:number};
const REACH=3.2;
/** A way through between two things that block: a gateway, a gap in a wall, an alley. */
export function inPassage(g:Game,x:number,z:number):boolean{
 const shut=(dx:number,dz:number)=>{for(let r=.8;r<=REACH;r+=.8)if(!g.walkable(x+dx*r,z+dz*r))return true;return false;};
 for(const [dx,dz] of [[1,0],[0,1],[.7,.7],[.7,-.7]] as const)if(shut(dx,dz)&&shut(-dx,-dz)&&!shut(-dz,dx)&&!shut(dz,-dx))return true;
 return false;
}
/** The nearest place to stand that leaves the way open for others. The same place when it already does, or when there is none near. */
export function besidePassage(g:Game,from:Point,x:number,z:number):Point{
 if(!inPassage(g,x,z))return {x,z};
 const base=Math.atan2(from.z-z,from.x-x);
 for(let r=3;r<=9;r+=1.5)for(let i=0;i<12;i++){
  const a=base+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/6,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
  if(g.walkable(px,pz)&&!inPassage(g,px,pz)&&g.workBoard.connected(g,from.x,from.z,px,pz))return {x:px,z:pz};
 }
 return {x,z};
}
