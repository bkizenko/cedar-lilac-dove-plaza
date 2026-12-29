/** The ways planes take, as pure geometry: a strip of ground beside the airport's house with three stands, and one whole trip from a stand here to a stand there. A trip is worked out once,
 *  second by second, so that where a plane is depends on nothing but when it left: it is the same after a save and moves evenly at any frame rate. Sizes and speeds are squeezed like the trains'. */
export type P={x:number;z:number};
/** the middle of the runway, the way planes land and start (yaw, front is +z at 0), and on which hand the house stands */
export type Strip={id:number;x:number;z:number;yaw:number;side:1|-1;/** the ground as laid: height in the middle, rise along, rise towards the house */y:number;ka:number;kn:number;/** where the house stands */hx?:number;hz?:number;/** the ground is made level */made?:true;/** the airport is no more; its runway still lies there */gone?:true};
export const STRIP={half:33,wide:4.2,/** from the middle of the runway to the noses of the stands, the front of the house, the middle of the house */stand:14.2,front:21.6,house:26.2,/** stands along the runway: our people's plane, a guest, our cargo plane */slots:[-19,0,19] as readonly number[],/** beyond the runway, behind the house, and the slope round it all */edge:5.4,back:31.4,ramp:13} as const;
/** a: along the runway, n: from its middle towards the house */
export const onStrip=(s:Strip,a:number,n:number):P=>({x:s.x+Math.sin(s.yaw)*a+Math.cos(s.yaw)*s.side*n,z:s.z+Math.cos(s.yaw)*a-Math.sin(s.yaw)*s.side*n});
export const ofStrip=(s:Strip,p:P)=>{const dx=p.x-s.x,dz=p.z-s.z;return{a:dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw),n:(dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw))*s.side};};
export const stripY=(s:Strip,a:number,n:number)=>s.y+s.ka*a+s.kn*n;
type Pose=readonly [x:number,z:number,yaw:number];
const TAU=Math.PI*2,mod=(a:number)=>{const m=((a%TAU)+TAU)%TAU;return m>TAU-1e-4?0:m;};
export type Bend={turn:-1|0|1;len:number};
/** The shortest way of arc, straight, arc between two headings. */
export function bends(p:Pose,q:Pose,r:number,out?:(x:number,z:number)=>number):Bend[]{
 let best:Bend[]=[],low=Infinity;
 for(const a of [1,-1] as const)for(const b of [1,-1] as const){
  // the middle of either circle, on the hand the turn goes to
  const ax=p[0]+a*r*Math.cos(p[2]),az=p[1]-a*r*Math.sin(p[2]),bx=q[0]+b*r*Math.cos(q[2]),bz=q[1]-b*r*Math.sin(q[2]),D=Math.hypot(bx-ax,bz-az);if(a!==b&&D<2*r)continue;
  const go=D<1e-6?p[2]:Math.atan2(bx-ax,bz-az),h=a===b?go:go+a*Math.asin(2*r/D),L=a===b?D:Math.sqrt(D*D-4*r*r),one=r*mod(a*(h-p[2])),two=r*mod(b*(q[2]-h));
  const way:Bend[]=[{turn:a,len:one},{turn:0,len:L},{turn:b,len:two}];let cost=one+L+two;if(cost>=low)continue;if(out)walk(p,way,r,12,(x,z)=>{cost+=out(x,z);});if(cost<low){low=cost;best=way;}
 }
 return best;
}
function walk(p:Pose,way:readonly Bend[],r:number,step:number,f:(x:number,z:number,yaw:number,turn:number)=>void):Pose{
 let [x,z,yaw]=p;for(const b of way){let left=b.len;while(left>1e-6){const d=Math.min(step,left),t=b.turn*d/r;/* the middle of the piece: exact for the straight and near enough on the arc */x+=Math.sin(yaw+t/2)*d;z+=Math.cos(yaw+t/2)*d;yaw+=t;left-=d;f(x,z,yaw,b.turn/r);}}
 return[x,z,yaw];
}
export type Trip={/** every sample: where, how it lies, when */x:Float32Array;y:Float32Array;z:Float32Array;yaw:Float32Array;pitch:Float32Array;bank:Float32Array;v:Float32Array;t:Float32Array;/** seconds, all in all */total:number;/** when it leaves the ground and touches it again */lift:number;down:number;/** when it is off the runway there, and off this one */clearHere:number;clearThere:number;metres:number};
export const FLY={taxi:7.6,start:19,/** metres a second a second */push:5,brake:4.4,ease:2.6,climb:.17,sink:.13,high:30,over:11,final:72} as const;
/** speed in the air and the width of its turns, by the age of the plane */
export const pace=(age:number)=>age>=10?{v:44,r:56}:age>=8?{v:38,r:52}:{v:27,r:42};
/** `ground`: the height of land or water anywhere. `half`: half the width of the world. */
export function tripOf(A:Strip,slotA:number,B:Strip,slotB:number,age:number,ground:(x:number,z:number)=>number,half:number):Trip{
 const S=STRIP,{v:fast,r:R}=pace(age),E=S.half,at=(s:Strip,a:number,n:number,back=false):Pose=>{const p=onStrip(s,a,n);return[p.x,p.z,s.yaw+(back?Math.PI:0)];};
 const X:number[]=[],Z:number[]=[],W:number[]=[],K:number[]=[],D:number[]=[],G:number[]=[];/* 0 here on the ground, 1 in the air, 2 there on the ground */let m=0,lift=0,down=0,off=0;
 const say=(g:number)=>(x:number,z:number,yaw:number,k:number)=>{const n=X.length;m+=n?Math.hypot(x-X[n-1],z-Z[n-1]):0;X.push(x);Z.push(z);W.push(yaw);K.push(k);D.push(m);G.push(g);};
 const lead=(from:Pose,stops:readonly (readonly [Pose,number])[],g:number)=>{let p=from;for(const [q,r] of stops){const yaw=p[2];walk(p,bends(p,q,r),r,.8,say(g));p=[q[0],q[1],W.length?W[W.length-1]:yaw];}return p;};
 const a0=S.slots[slotA],b0=S.slots[slotB],turn=3.7;
 {const p=at(A,a0,S.stand);say(0)(p[0],p[1],p[2],0);}
 // out of the stand on to the runway, back to its beginning, round, and away
 let p=lead(at(A,a0,S.stand),[[at(A,a0,0,true),S.stand/2],[at(A,Math.min(a0-1,-22),0,true),8],[at(A,-E+4,turn,true),turn],[at(A,-E+4,-turn),turn],[at(A,-22,0),turn]],0);
 off=D[D.length-1];const need=FLY.start**2/(2*FLY.push);walk(p,[{turn:0,len:need}],1,.8,say(0));lift=D[D.length-1];walk([X[X.length-1],Z[Z.length-1],W[W.length-1]],[{turn:0,len:E+24-(-22+need)}],1,2,say(1));p=[X[X.length-1],Z[Z.length-1],W[W.length-1]];
 const rim=half-14,far=(x:number,z:number)=>Math.max(0,Math.abs(x)-rim)*.6+Math.max(0,Math.abs(z)-rim)*.6;
 const land=at(B,-E-FLY.final,0),touch=-25;walk(p,bends(p,land,R,far),R,2,say(1));p=[X[X.length-1],Z[Z.length-1],W[W.length-1]];walk(p,[{turn:0,len:FLY.final+E+touch}],1,2,say(1));down=D[D.length-1];
 p=[X[X.length-1],Z[Z.length-1],W[W.length-1]];
 lead(p,[[at(B,21,0),8],[at(B,E-4,turn),turn],[at(B,E-4,-turn,true),turn],[at(B,Math.max(b0+1,21.5),0,true),turn],[at(B,b0,0,true),8],[at(B,b0,S.stand),S.stand/2]],2);
 const N=X.length,total=D[N-1],y=new Float32Array(N),v=new Float32Array(N),t=new Float32Array(N),pitch=new Float32Array(N),bank=new Float32Array(N);
 // how high: up from here, down to there, over whatever stands between
 const onA=(i:number)=>{const q=ofStrip(A,{x:X[i],z:Z[i]});return stripY(A,q.a,q.n);},onB=(i:number)=>{const q=ofStrip(B,{x:X[i],z:Z[i]});return stripY(B,q.a,q.n);};
 let i0=0,i1=N-1;while(D[i0]<lift)i0++;while(D[i1]>down)i1--;const yA=onA(i0),yB=onB(i1);let top=Math.max(yA,yB)+FLY.high;for(let i=i0;i<=i1;i+=4)top=Math.max(top,ground(X[i],Z[i])+FLY.over+6);
 top=Math.min(top,Math.max(yA,yB)+Math.max(FLY.high*.6,(down-lift)*.07));const rise=(d:number,k:number)=>k*d*d/(d+26);
 for(let i=0;i<N;i++)y[i]=G[i]===0?onA(i):G[i]===2?onB(i):Math.min(top,yA+rise(D[i]-lift,FLY.climb),yB+rise(down-D[i],FLY.sink));
 for(let i=i0;i<=i1;i++)if(D[i]-lift>70&&down-D[i]>80)y[i]=Math.max(y[i],ground(X[i],Z[i])+FLY.over);
 const soft=(q:Float32Array,a:number,b:number,times:number)=>{const c=new Float32Array(N);for(let k=0;k<times;k++){c.set(q);for(let i=a+1;i<b;i++)q[i]=(c[i-1]+c[i]*2+c[i+1])/4;}};soft(y,i0,i1,90);
 // how fast: no faster than the place allows, and time to get there and to stop
 for(let i=0;i<N;i++)v[i]=G[i]===1?fast:D[i]>=off&&D[i]<=lift?FLY.start:D[i]>=down&&D[i]<down+48?FLY.start:K[i]?FLY.taxi*.72:FLY.taxi;
 for(let i=0;i<N;i++)if(D[i]>down)v[i]=Math.min(v[i],Math.max(FLY.taxi*(K[i]?.72:1),Math.sqrt(Math.max(0,FLY.start**2-2*FLY.brake*(D[i]-down)))));
 v[0]=.35;for(let i=1;i<N;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]**2+2*(D[i]>off?FLY.push:FLY.ease)*(D[i]-D[i-1])));v[N-1]=.35;for(let i=N-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*(G[i]===1||D[i]<down+48&&D[i]>=down?FLY.brake:FLY.ease)*(D[i+1]-D[i])));
 for(let i=1;i<N;i++)t[i]=t[i-1]+(D[i]-D[i-1])/Math.max(.2,(v[i]+v[i-1])/2);
 for(let i=1;i<N-1;i++){const d=D[i+1]-D[i-1]||1;pitch[i]=Math.atan2(y[i+1]-y[i-1],d);bank[i]=G[i]===1?-Math.max(-.62,Math.min(.62,K[i]*v[i]*v[i]*.036)):0;if(G[i]===1){const u=D[i]-lift,w=down-D[i];pitch[i]+=.07*Math.max(0,1-u/50)+.085*Math.max(0,1-w/34);}}
 soft(bank,i0,i1,260);soft(pitch,Math.max(1,i0-8),Math.min(N-2,i1+8),60);
 const when=(d:number)=>{let i=0;while(i<N-1&&D[i]<d)i++;return t[i];};
 return{x:Float32Array.from(X),y,z:Float32Array.from(Z),yaw:Float32Array.from(W),pitch,bank,v,t,total:t[N-1],lift:when(lift),down:when(down),clearHere:when(lift+30),clearThere:when(total-S.stand*Math.PI/2),metres:total};
}
export type Lie={x:number;y:number;z:number;yaw:number;pitch:number;bank:number;v:number};
export function lieAt(p:Trip,s:number):Lie{
 let lo=0,hi=p.t.length-1;const v=Math.max(0,Math.min(p.total,s));while(hi-lo>1){const m=(lo+hi)>>1;if(p.t[m]<=v)lo=m;else hi=m;}
 const k=(v-p.t[lo])/(p.t[hi]-p.t[lo]||1),f=(a:Float32Array)=>a[lo]+(a[hi]-a[lo])*k;return{x:f(p.x),y:f(p.y),z:f(p.z),yaw:f(p.yaw),pitch:f(p.pitch),bank:f(p.bank),v:f(p.v)};
}
