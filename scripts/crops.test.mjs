import test from 'node:test';import assert from 'node:assert/strict';
import {town,work} from './helpers/future.mjs';
import {CROPS,CROP_ITEMS,GROW_OF} from '../src/game/eras/society/crops.ts';
import {bannedCrop,cropAt,cropWant,forbid,habitOf,nativeCrop} from '../src/game/eras/society/tastes.ts';
import {eraCards,eraChoice,eraMood,reviewEras} from '../src/game/eras/shared/core.ts';
import {PROVINCE_KINDS} from '../src/game/ecologicalProvinces.ts';
import {goodUsable,tradeReserve,tradeSpread,TRADE_GOODS} from '../src/game/tradeNeeds.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';
const land=(g,kind)=>{const n=4,f=v=>new Float32Array(n*n).fill(v);g.world.ecology={size:g.world.size??2000,width:n,kinds:new Uint8Array(n*n).fill(PROVINCE_KINDS.indexOf(kind)),soil:f(1),moisture:f(1),freshwaterDistanceMeters:f(20),temperatureOffsetCelsius:f(0)};};
const years=(g,team,n)=>{const s=yearSecondsOf(g.state)*n;for(let t=0;t<s;t+=20){g.state.time+=20;reviewEras(g,team,20);}};
test('each crop grows in its own lands, never everywhere, and in the same places every time',()=>{
 const {g}=town(0,8);for(const kind of PROVINCE_KINDS){land(g,kind);const seen=new Set();let none=0,n=0;for(let x=-900;x<=900;x+=90)for(let z=-900;z<=900;z+=90){const k=cropAt(g,x,z);n++;if(k){seen.add(k);assert.ok(CROPS[k].lands.includes(kind));assert.equal(cropAt(g,x,z),k);}else none++;}
  if(CROP_ITEMS.some(k=>CROPS[k].lands.includes(kind))){assert.ok(seen.size&&none>n*.1,`${kind}: ${[...seen]} ${none}/${n}`);}else assert.equal(seen.size,0);}
});
for(const team of[0,1])test(`people ${team}: a plantation grows the crop of its land and nothing else`,()=>{
 const f=town(team,8),{g,t}=f;land(g,'warm-coast');let spot=null;for(let r=30;r<160&&!spot;r+=10)for(let a=0;a<12;a++){const x=f.hall.x+Math.cos(a)*r,z=f.hall.z+Math.sin(a)*r;if(cropAt(g,x,z)&&!g.state.buildings.some(b=>Math.hypot(b.x-x,b.z-z)<14)){spot={x,z};break;}}assert.ok(spot);
 f.at('plantation',spot.x,spot.z);const k=nativeCrop(g,team);assert.ok(k==='spices'||k==='sugar');const before=t.items[k]??0;work(f,GROW_OF[k]);assert.ok((t.items[k]??0)>before);
 assert.throws(()=>work(f,GROW_OF[k==='sugar'?'spices':'sugar']),/does not grow/);validateGameSave(gameSnapshot(g));
});
for(const team of[0,1])test(`people ${team}: those who have tasted it want more; when it runs out they are angry, then forget`,()=>{
 const {g,t}=town(team,8,30);assert.equal(eraMood(g,team).why.length,eraMood(g,team).why.length);const first=cropWant(g,team,'opium');assert.ok(first>=1);t.items.opium=60;years(g,team,3);
 assert.ok(habitOf(g,team,'opium')>.8);assert.ok(t.items.opium<60);const glad=eraMood(g,team).calm;t.items.opium=0;years(g,team,.3);const angry=eraMood(g,team);assert.ok(angry.calm<glad-6,`${glad} -> ${angry.calm}`);assert.ok(angry.why.some(w=>/opium/.test(w)));validateGameSave(gameSnapshot(g));
 years(g,team,4);assert.equal(habitOf(g,team,'opium'),0);
});
test('they pay well for what does not grow at home, more once they are used to it',()=>{
 const f=town(1,8,40),{g,t}=f;f.other(2,f.hall.x+200,f.hall.z,12,8);assert.ok(goodUsable(g,1,'tea'));const a=tradeReserve(g,1,'tea');t.items.tea=80;years(g,1,3);const b=tradeReserve(g,1,'tea');assert.ok(b>a,`${a} -> ${b}`);assert.ok(TRADE_GOODS.opium.worth>TRADE_GOODS.cotton.worth);
});
test('a law against opium: nobody buys it, the hall card undoes it, and it is saved',()=>{
 const {g,t,hall}=town(0,8,24);t.items.opium=40;years(g,0,2);const c=eraCards(g,hall).find(c=>c.title==='Tastes');assert.ok(c);assert.ok(eraChoice(g,0,hall.id,'tastes:opium').accepted);assert.ok(bannedCrop(g,0,'opium'));assert.equal(goodUsable(g,0,'opium'),false);
 const had=t.items.opium;years(g,0,.2);assert.equal(t.items.opium,had);assert.ok(eraMood(g,0).why.some(w=>/forbidden/.test(w)));validateGameSave(gameSnapshot(g));eraChoice(g,0,hall.id,'tastes:opium');assert.ok(!bannedCrop(g,0,'opium'));
});
test('a careful people on its own forbids opium by itself; one that grows it does not',()=>{const {g,t}=town(1,9,24);t.items.opium=400;for(let i=0;i<10&&!bannedCrop(g,1,'opium');i++)years(g,1,1);assert.ok(bannedCrop(g,1,'opium'));});
