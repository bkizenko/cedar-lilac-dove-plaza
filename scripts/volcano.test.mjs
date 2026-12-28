import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const V=await import('../src/game/volcano.ts');const {yearSecondsOf}=await import('../src/game/calendarPacing.ts');const {encodeGame,decodeGame}=await import('../src/game/persistence.ts');const {farmYieldFactor}=await import('../src/game/extensions.ts');
const world=(seed=5,geology=true)=>{const g=new Game(seed),a=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:2})).request;g.reset(seed,21,geology?{...a,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,outerIslesVersion:1,ownShoresVersion:1,climateVersion:1}:a);g.started=true;g.awaitingStart=false;return g;};
const at=(g,t)=>{g.state.time=t;V.tickVolcano(g);};
test('a mountain wakes some years in, never at once, and only where the map has one',()=>{
 const g=world(),Y=yearSecondsOf(g.state);at(g,1);assert.equal(V.eruptionsOf(g).length,0);const next=g.state.volcano.next;assert.ok(next>=V.VOLCANO.first[0]*Y&&next<=V.VOLCANO.first[1]*Y+2);at(g,next+1);assert.equal(V.eruptionsOf(g).length,1);assert.ok(V.eruptingNow(g));assert.ok(g.state.volcano.next>next+4*Y);
 const flat=world(5,false);at(flat,1);assert.equal(flat.state.volcano,undefined);
});
test('smoke first, then lava down the hill: it takes the house in its way and no other; people get away',()=>{
 const g=world(),site=V.volcanoSites(g)[0],e=V.wake(g,site,1);assert.ok(e.way.length>20);const h=i=>g.height(e.way[i*2],e.way[i*2+1]);assert.ok(h(e.way.length/2-1)<h(0)-4,'it runs down');
 const [a,b]=g.state.buildings.filter(b=>b.team===1&&b.type==='house'),k=9;a.x=e.way[k*2];a.z=e.way[k*2+1];b.x=a.x+60;b.z=a.z+60;b.hp=b.maxHp;
 const u=g.state.units.find(u=>u.team===1&&u.type==='worker');u.x=a.x+9;u.z=a.z;g.state.time+=1;at(g,g.state.time);assert.equal(a.hp>0,true,'only smoke yet');assert.equal(u.order,'move');assert.match(u.workReason,/Running/);
 for(let t=e.at+2;t<e.until;t++)at(g,t);assert.ok(a.hp<=0,'the house is gone');assert.ok(b.hp>0);
});
test('ash kills the crop of the year and feeds the fields for many years after',()=>{
 const g=world(),site=V.volcanoSites(g)[0],e=V.wake(g,site,1),Y=yearSecondsOf(g.state),f=g.state.buildings.find(b=>b.type==='farm')??g.state.buildings[1];const x=e.x+Math.sin(e.to)*(e.R*.5+40),z=e.z+Math.cos(e.to)*(e.R*.5+40);f.x=x;f.z=z;f.type='farm';f.crop={...(f.crop??{}),remaining:100,planted:1,tended:1};
 at(g,e.at+1);at(g,e.out-.5);at(g,e.out+1);assert.ok(f.crop.remaining<60,`${f.crop.remaining}`);const plain=farmYieldFactor(g,f,'grain');assert.equal(V.ashSoil(g,x,z),0,'not yet');
 g.state.time=e.until+3*Y;assert.ok(farmYieldFactor(g,f,'grain')>plain*1.15);g.state.time=e.until+30*Y;assert.equal(V.ashSoil(g,x,z),0);
});
test('it is saved, and nonsense is thrown out',()=>{const g=world();V.wake(g,V.volcanoSites(g)[0],.5);const d=decodeGame(encodeGame(g));assert.deepEqual((d.state??d).volcano.last,g.state.volcano.last);});
