import * as THREE from 'three';
const a=new THREE.Color(),b=new THREE.Color();
/** Ground nothing ever grew on: from the low places to the heights in two colours, with only the light and dark of the painted ground kept. */
export function strangeGround(out:Float32Array,at:ArrayLike<number>,from:number,to:number,low:string,high:string){
 a.set(low);b.set(high);for(let i=from;i<to;i++){const k=i*3,light=.72+.56*Math.min(1,(out[k]+out[k+1]+out[k+2])/1.2),t=Math.max(0,Math.min(1,(at[k+1]+4)/26+.12*Math.sin(at[k]*.09)*Math.cos(at[k+2]*.07)));for(const[j,x,y]of[[0,a.r,b.r],[1,a.g,b.g],[2,a.b,b.b]]as const)out[k+j]=(x+(y-x)*t)*light;}
}
