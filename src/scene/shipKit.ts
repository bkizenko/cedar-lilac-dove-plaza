/** Small parts a shipwright puts on a hull: plates, spars, ropes, guns, boats, rails. Every part carries its own paint. Used by shipyard.ts; the hull itself is lofted in shipHulls.ts. +z is the bow, y=0 the water. */
import * as THREE from 'three';
export type Hull={deck:(z:number)=>number;rail:(z:number)=>number;side:(z:number)=>number;/** half width at this height on her side */on:(z:number,y:number)=>number};
export type V=readonly [number,number,number];
type Turn={rx?:number;ry?:number;rz?:number};
export class Kit{
 readonly parts:THREE.BufferGeometry[]=[];readonly h:Hull;
 constructor(h:Hull){this.h=h;}
 private add(g:THREE.BufferGeometry,c:string,k=1){const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();for(const a of Object.keys(n.attributes))if(a!=='position'&&a!=='normal'&&a!=='uv')n.deleteAttribute(a);const q=n.getAttribute('position').count;if(!n.getAttribute('uv'))n.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(q*2),2));if(!n.getAttribute('normal'))n.computeVertexNormals();const col=new THREE.Color(c),a=new Float32Array(q*3);for(let i=0;i<q;i++){a[i*3]=Math.min(1,col.r*k);a[i*3+1]=Math.min(1,col.g*k);a[i*3+2]=Math.min(1,col.b*k);}n.setAttribute('color',new THREE.Float32BufferAttribute(a,3));this.parts.push(n);return this;}
 private put(g:THREE.BufferGeometry,x:number,y:number,z:number,c:string,t?:Turn,k=1){if(t?.rz)g.rotateZ(t.rz);if(t?.rx)g.rotateX(t.rx);if(t?.ry)g.rotateY(t.ry);g.translate(x,y,z);return this.add(g,c,k);}
 /** a shape made elsewhere, in one colour */
 solid(g:THREE.BufferGeometry,c:string){return this.add(g,c);}
 /** y is the middle */
 box(w:number,h:number,d:number,x:number,y:number,z:number,c:string,t?:Turn){return this.put(new THREE.BoxGeometry(w,h,d),x,y,z,c,t);}
 /** stands on y */
 block(w:number,h:number,d:number,x:number,y:number,z:number,c:string,t?:Turn){return this.box(w,h,d,x,y+h/2,z,c,t);}
 pair(w:number,h:number,d:number,x:number,y:number,z:number,c:string,t?:Turn){this.box(w,h,d,x,y,z,c,t);return this.box(w,h,d,-x,y,z,c,t&&{rx:t.rx,ry:-(t.ry??0),rz:-(t.rz??0)});}
 /** a plate lying on her side, both sides */
 lay(w:number,h:number,d:number,y:number,z:number,c:string,out=0){return this.pair(w,h,d,this.h.on(z,y)+out,y,z,c);}
 /** a timber following her side from one height to another */
 rib(z:number,y0:number,y1:number,r:number,c:string){const m=(y0+y1)/2;this.both([this.h.on(z,y0),y0,z],[this.h.on(z,m),m,z],r,c,4);return this.both([this.h.on(z,m),m,z],[this.h.on(z,y1),y1,z],r,c,4);}
 /** a rubbing strake along her side */
 wale(z0:number,z1:number,y:number,r:number,c:string,n=9){let a:V|undefined;for(let i=0;i<=n;i++){const z=z0+(z1-z0)*i/n,b:V=[this.h.on(z,y),y,z];if(a)this.both(a,b,r,c,4);a=b;}return this;}
 /** planks between two lines along the ship, both sides, seen from above and below */
 skin(lines:readonly (readonly [V,V])[],c:string){const pos:number[]=[];for(let i=1;i<lines.length;i++){const [a,b]=lines[i-1],[d,e]=lines[i];for(const s of[1,-1]){const f=(v:V)=>[v[0]*s,v[1],v[2]];for(const t of [[a,b,e],[a,e,d],[a,e,b],[a,d,e]])for(const v of t)pos.push(...f(v));}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return this.add(g,c);}
 /** stands on y */
 cyl(r0:number,r1:number,h:number,x:number,y:number,z:number,c:string,n=8){const g=new THREE.CylinderGeometry(r1,r0,h,n);return this.put(g,x,y+h/2,z,c);}
 /** an open ring or tub standing on y */
 tub(r:number,h:number,x:number,y:number,z:number,c:string,n=8){const g=new THREE.CylinderGeometry(r,r*.94,h,n,1,true),i=new THREE.CylinderGeometry(r*.88,r*.88,h,n,1,true);const ix=i.index!;for(let k=0;k<ix.count;k+=3){const a=ix.getX(k);ix.setX(k,ix.getX(k+1));ix.setX(k+1,a);}i.computeVertexNormals();this.put(g,x,y+h/2,z,c);this.put(i,x,y+h/2,z,c,undefined,.6);return this.cyl(r*.94,r*.94,.04,x,y,z,c,n);}
 /** a bar, spar or rope from one point to another */
 bar(a:V,b:V,r:number,c:string,n=4,r1=r){const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length();if(l<1e-4)return this;const g=new THREE.CylinderGeometry(r1,r,l,n,1,r<.03);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);return this.add(g,c);}
 both(a:V,b:V,r:number,c:string,n=4,r1=r){this.bar(a,b,r,c,n,r1);return this.bar([-a[0],a[1],a[2]],[-b[0],b[1],b[2]],r,c,n,r1);}
 /** a block with a smaller top; dz moves the top forward */
 taper(w0:number,d0:number,w1:number,d1:number,h:number,x:number,y:number,z:number,c:string,dz=0,ry=0){const g=new THREE.BoxGeometry(1,1,1),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const up=p.getY(i)>0;p.setXYZ(i,p.getX(i)*(up?w1:w0),up?h:0,p.getZ(i)*(up?d1:d0)+(up?dz:0));}g.computeVertexNormals();return this.put(g,x,y,z,c,{ry});}
 /** a plate cut to an outline (x,z), its underside at y */
 plate(outline:readonly (readonly [number,number])[],y:number,h:number,c:string){const s=new THREE.Shape();outline.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);g.translate(0,y,0);return this.add(g,c);}
 dome(r:number,x:number,y:number,z:number,c:string,flat=1){const g=new THREE.SphereGeometry(r,8,4,0,Math.PI*2,0,Math.PI/2);g.scale(1,flat,1);return this.put(g,x,y,z,c);}
 /** a boat keel down on chocks, or keel up */
 boat(l:number,x:number,y:number,z:number,c:string,inside='#8d7350'){const w=l*.3,h=l*.17;this.taper(w*.45,l*.7,w,l,h,x,y,z,c);return this.box(w*.72,.03,l*.76,x,y+h+.012,z,inside);}
 /** posts and a line along the edge of the deck, both sides */
 rails(z0:number,z1:number,n:number,h:number,c:string,inset=.12,r=.018){let was:V|undefined;for(let i=0;i<=n;i++){const z=z0+(z1-z0)*i/n,x=Math.max(.05,this.h.side(z)-inset),y=this.h.rail(z);this.both([x,y,z],[x,y+h,z],r,c,3);const top:V=[x,y+h,z];if(was){this.both(was,top,r,c,3);this.both([was[0],was[1]-h*.5,was[2]],[x,y+h*.5,z],r*.8,c,3);}was=top;}return this;}
 /** A gun house of a great ship: barbette, a sloped steel box and its long barrels. yaw 0 looks ahead. */
 turret(x:number,y:number,z:number,s:number,n:number,len:number,yaw:number,c:string,dark:string,barbette=0){
  const f=(px:number,pz:number):[number,number]=>[x+px*Math.cos(yaw)+pz*Math.sin(yaw),z-px*Math.sin(yaw)+pz*Math.cos(yaw)];
  if(barbette>0)this.cyl(s*.62,s*.62,barbette,x,y,z,c,12);const b=y+barbette;this.cyl(s*.66,s*.66,s*.07,x,b,z,dark,12);this.taper(s*1.36,s*1.7,s*1.2,s*1.3,s*.46,x,b+s*.06,z,c,-s*.12,yaw);
  this.box(s*1.7,s*.13,s*.16,...(([a,q]):[number,number,number]=>[a,b+s*.44,q])(f(0,-s*.55)),dark,{ry:yaw});this.block(s*.2,s*.13,s*.2,...(([a,q]):[number,number,number]=>[a,b+s*.52,q])(f(s*.3,-s*.3)),c);
  for(let i=0;i<n;i++){const o=(i-(n-1)/2)*s*.4,[ax,az]=f(o,s*.6),[bx,bz]=f(o,s*.6+len*.35),[cx,cz]=f(o,s*.6+len),[dx,dz]=f(o,s*.6+len*1.02),up=b+s*.3;this.bar([ax,up,az],[bx,up+len*.018,bz],s*.105,c,7,s*.085);this.bar([bx,up+len*.018,bz],[cx,up+len*.05,cz],s*.07,c,6,s*.05);this.bar([cx,up+len*.05,cz],[dx,up+len*.051,dz],s*.055,'#15181a',6);}
  return this;}
 /** a light gun in a tub, two thin barrels cocked at the sky */
 flak(x:number,y:number,z:number,s:number,yaw:number,c:string,dark:string){this.tub(s*.55,s*.32,x,y,z,c,8);this.block(s*.3,s*.34,s*.3,x,y,z,dark);const dx=Math.sin(yaw),dz=Math.cos(yaw);for(const o of[-.09,.09])this.bar([x+dz*o*s,y+s*.3,z-dx*o*s],[x+dz*o*s+dx*s*.62,y+s*.72,z-dx*o*s+dz*s*.62],s*.035,dark,4);return this;}
 funnel(x:number,y:number,z:number,w:number,d:number,h:number,rake:number,c:string,cap:string){const g=new THREE.CylinderGeometry(.5,.52,1,12),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const u=p.getY(i)+.5;p.setXYZ(i,p.getX(i)*w,u*h,p.getZ(i)*d-u*h*rake);}g.computeVertexNormals();this.put(g,x,y,z,c);const t=new THREE.CylinderGeometry(.53,.53,h*.14,12);t.scale(w,1,d);this.put(t,x,y+h*.95,z-h*.95*rake,cap);const hole=new THREE.CylinderGeometry(.42,.42,.02,12);hole.scale(w,1,d);this.put(hole,x,y+h*1.022,z-h*1.02*rake,'#0c0d0e');return this;}
 /** a mast held by its shrouds, with the steps the crew climbs by */
 rigged(z:number,h:number,r:number,c:string,o:{n?:number;aft?:number;rope?:string;top?:number;rungs?:number;x?:number}={}){const y=this.h.deck(z),n=o.n??3,rope=o.rope??'#2c2620',up=y+h*(o.top??.72),cx=o.x??0;this.cyl(r,r*.55,h,cx,y,z,c,8);
  const foot=(i:number):V=>{const q=z-(o.aft??.25)-i*.32*(h/7);return[Math.max(.1,this.h.side(q)-.02),this.h.rail(q),q];};
  for(let i=0;i<n;i++)this.both(foot(i),[.05,up,z],.014,rope,3);const a=foot(0),b=foot(n-1);for(let k=1;k<=(o.rungs??5);k++){const t=k/((o.rungs??5)+1);this.both([a[0]*(1-t)+.05*t,a[1]*(1-t)+up*t,a[2]*(1-t)+z*t],[b[0]*(1-t)+.05*t,b[1]*(1-t)+up*t,b[2]*(1-t)+z*t],.009,rope,3);}return this;}
}
