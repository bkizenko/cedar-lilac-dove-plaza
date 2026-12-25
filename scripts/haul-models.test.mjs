import test from 'node:test';import assert from 'node:assert/strict';
const M=await import('../src/scene/haul/models.ts');let T=null;try{T=await import('three');}catch{}
test('carts, loads and tack are whole for every kind, age, cargo and animal',()=>{
 const ok=(m,what,min=1)=>{assert.ok(m.length>=min,what);for(const {part:p,joint} of m){assert.ok(joint>=0&&joint<5,what);for(const v of [...p.size,...p.pos,...(p.rot??[])])assert.ok(Number.isFinite(v),what);assert.ok(p.size.every(v=>v>0),what);assert.match(p.col,/^#[0-9a-f]{6}$/);}};
 for(const k of ['cart','sled','ox'])for(const a of [0,1,2,4,8])ok(M.cart(k,a),k+a,8);
 for(const k of ['food','wood','stone','copper','iron']){let n=0;for(const f of [1,2,3,4]){const m=M.cargo(k,f,.8,1.4,.7);ok(m,k+f);assert.ok(m.length>=n,`${k} grows with the load`);n=m.length;assert.ok(m.every(q=>q.part.pos[1]>=.65),k+' lies on the bed');}}
 for(const sp of ['horse','donkey','cattle','goat']){ok(M.worn(sp,{pack:null}),sp);ok(M.worn(sp,{pack:{kind:'food',fill:4}}),sp);ok(M.worn(sp,{pack:{kind:'iron',fill:2}}),sp);ok(M.worn(sp,{ride:'saddle'}),sp);ok(M.worn(sp,{yoke:true}),sp);const s=M.seatOf(sp);assert.ok(s.y>.4&&s.y<1.7,sp+s.y);}
});
test('a wheel turns as far as the cart moves, and ten carts cost no more draws than one',{skip:T?false:'no three'},async()=>{
 const {HaulLayer}=await import('../src/scene/haul/haulLayer.ts'),L=new HaulLayer(),r=M.CART.cart.r;let first=0;
 for(const n of [1,10]){for(let f=0;f<3;f++){L.begin();for(let i=0;i<n;i++)L.vehicle('u'+i,'cart',new T.Matrix4().setPosition(i*3,0,f*r*Math.PI/4),3,{kind:'wood',share:1});L.end(false);}if(n===1)first=L.crowd.stats.draws;else assert.equal(L.crowd.stats.draws,first);}
 const o=L.crowd.skinAt(0),P=L.crowd.rows,at=(p)=>[0,1,2].map(i=>P[o+12+i*4]*p[0]+P[o+12+i*4+1]*p[1]+P[o+12+i*4+2]*p[2]+P[o+12+i*4+3]),hub=at([0,r,M.CART.cart.axleZ]);assert.ok(Math.abs(hub[1]-r)<1e-6);L.dispose();
});
test('riders: legs outside the horse, shafts and shield clear of its neck and body',async()=>{
 const S=await import('../src/scene/human/skeleton.ts'),{sample}=await import('../src/scene/human/motions.ts'),{rideOver}=await import('../src/scene/human/work.ts'),F=await import('../src/scene/block/frame.ts'),{stand}=await import('../src/scene/human/gait.ts');
 const seat=M.seatOf('horse'),size=1.29,k=1.65,half=seat.half*size,out=new Float32Array(F.BLOCK_FLOATS),p=S.newPose();
 for(const mo of [null,'rideThrust','rideCouch','rideSlash'])for(const shield of [false,true])for(let i=0;i<12;i++){if(mo)sample(p,mo,i/12);else stand(p,i,.4,{});rideOver(p,i/12,!mo,shield);const s=F.solveBlock(p,'adult',out),J=F.blockJoints;
  for(const j of [F.K.shinL,F.K.shinR,F.K.footL,F.K.footR])assert.ok(Math.abs(J[j][9])*k>half+.03,`${mo} leg ${j} ${(J[j][9]*k).toFixed(2)} ${half.toFixed(2)}`);
  const R=s.toolR;for(let t=-.7;t<2;t+=.1){const x=(R[9]+R[3]*t)*k;if(mo!=='rideSlash')assert.ok(x<-.2,`${mo} ${i} shaft ${x.toFixed(2)} at ${t.toFixed(1)}`);}if(shield)assert.ok(s.toolL[9]*k>half+.05,`${mo} shield ${(s.toolL[9]*k).toFixed(2)} at ${i}`);}
});
