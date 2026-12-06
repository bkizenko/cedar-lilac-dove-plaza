import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {unlockedLevel,instrumentsAt,nextUnlock,eraScale,generateRhythm,generateMelody,songFor,barEvents,isRestBar,epochOf,collectGatherings,audibleSites,gatheringGain,eveningFactor,instrumentRecipe,INSTRUMENTS,STOCK_METER,STOCK_SCALES,SONG_BARS,LEVEL_RULES} from '../src/scene/gatheringMusic.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
const P={seed:777,team:0,site:'camp0',stock:1,age:0,level:0,time:0};

test('unlocks start at the camp fire and are earned by institutions and age',()=>{
 assert.equal(unlockedLevel({age:0,built:[]}),0);
 assert.deepEqual(instrumentsAt(0,0),['clap','drum']);
 assert.equal(unlockedLevel({age:0,built:['hearth']}),1);
 assert.equal(unlockedLevel({age:0,built:['hearth','potter']}),2);
 assert.equal(unlockedLevel({age:0,built:['potter']}),0,'craft alone does not skip the hearth');
 assert.equal(unlockedLevel({age:0,built:['hearth','potter','workshop']}),2,'lyre waits for the Bronze Age');
 assert.equal(unlockedLevel({age:1,built:new Set(['hearth','potter','workshop'])}),3);
 assert.equal(unlockedLevel({age:3,built:['hearth','workshop','market']}),4);
 assert.equal(unlockedLevel({age:5,built:['hearth','workshop','market','university']}),6);
 assert.equal(unlockedLevel({age:5,built:['hearth','workshop','market']}),5);
 assert.equal(nextUnlock({age:5,built:['hearth','workshop','market','university']}),null);
 assert.match(nextUnlock({age:0,built:[]}),/hearth/i);
});
test('instruments are era-true: nothing plays before its age',()=>{
 for(const lv of [0,3,6])for(const age of [0,1,2,3,4,5])for(const i of instrumentsAt(lv,age))assert.ok(age>=INSTRUMENTS[i].minAge,`${i} at age ${age}`);
 assert.ok(!instrumentsAt(6,0).includes('viol'));assert.ok(instrumentsAt(6,5).includes('viol'));
});
test('scale: era limits the note count and the language stock picks the mode',()=>{
 assert.equal(eraScale(1,0,0).intervals.length,4);assert.equal(eraScale(1,0,1).intervals.length,5);assert.equal(eraScale(1,0,2).intervals.length,7);
 assert.notDeepEqual(eraScale(1,0,3).intervals,eraScale(1,5,3).intervals);
 assert.equal(eraScale(1,5,3).name,'phrygian dominant');
 for(let st=0;st<10;st++){const s=eraScale(9,st,4);assert.ok(s.root>=43&&s.root<=50);assert.ok(STOCK_SCALES[st]);}
});
test('rhythm: stock biases the meter; same seed gives the same bar',()=>{
 assert.equal(generateRhythm(5,0,0).steps,8);assert.equal(generateRhythm(5,1,0).steps,6);assert.equal(generateRhythm(5,5,0).steps,7);assert.equal(generateRhythm(5,6,0).steps,5);
 assert.deepEqual(generateRhythm(5,3,2),generateRhythm(5,3,2));
 const r=generateRhythm(5,0,0);assert.ok(r.drum.includes(0));assert.ok(r.clap.length>0);
 for(const s of STOCK_METER)assert.ok(s.reduce((a,b)=>a+b,0)>=5);
});
test('melody: seed to melody is pure, four bars, cadence on the root',()=>{
 const rh=generateRhythm(9,2,1),a=generateMelody(9,5,rh),b=generateMelody(9,5,rh),c=generateMelody(10,5,rh);
 assert.deepEqual(a,b);assert.notDeepEqual(a,c);assert.equal(a.length,4);
 assert.equal(a[3][a[3].length-1].deg,0);
 for(const bar of a)for(const n of bar){assert.ok(n.step>=0&&n.step<rh.steps);assert.ok(n.len>=1);assert.ok(n.deg>=-1&&n.deg<=6);}
});
test('songs differ by world, society and place; drift over game time; are stable within an epoch',()=>{
 const s0=songFor(P);assert.deepEqual(s0,songFor(P));
 assert.notDeepEqual(s0.melody,songFor({...P,seed:778}).melody);
 assert.notDeepEqual(s0.melody,songFor({...P,team:1}).melody);
 assert.notDeepEqual(s0.melody,songFor({...P,site:'b9'}).melody);
 assert.deepEqual(songFor({...P,time:10}).melody,s0.melody);
 assert.notDeepEqual(songFor({...P,time:3000}).melody,s0.melody,'the tune drifts');
 assert.equal(epochOf(299),0);assert.equal(epochOf(300),1);assert.equal(epochOf(NaN),0);
 const late=songFor({...P,time:1e9});assert.ok(late.bpm>=60&&late.bpm<=112);
});
test('a camp fire alone makes only rhythm; a hearth adds a hum; the lead is an unlocked instrument',()=>{
 const camp=songFor(P);assert.equal(camp.lead,null);
 for(let b=0;b<SONG_BARS;b++)for(const e of barEvents(camp,b))assert.ok(e.inst==='clap'||e.inst==='drum');
 const hum=songFor({...P,level:1});assert.equal(hum.lead,'hum');assert.ok([...Array(8).keys()].some(b=>barEvents(hum,b).some(e=>e.inst==='hum')));
 for(const lv of [2,3,4,5,6]){const s=songFor({...P,level:lv,age:lv});assert.ok(s.instruments.includes(s.lead));assert.notEqual(s.lead,'hum');}
 const top=songFor({...P,level:6,age:5}),used=new Set();for(let b=0;b<12;b++)for(const e of barEvents(top,b))used.add(e.inst);
 for(const i of used)assert.ok(top.instruments.includes(i),i);
 assert.ok(used.has('bells')&&used.has('choir'));
});
test('rest bars keep only a soft drum; events are deterministic and bounded',()=>{
 const s=songFor({...P,level:6,age:5});let rests=0;
 for(let b=0;b<SONG_BARS+s.restBars;b++){const ev=barEvents(s,b);assert.deepEqual(ev,barEvents(s,b));assert.ok(ev.length<=40);
  if(isRestBar(s,b)){rests++;assert.ok(ev.every(e=>e.inst==='drum'&&e.vel<=.4));}
  for(const e of ev)assert.ok(e.step>=0&&e.step<s.steps+.001&&e.vel>0&&e.vel<=1);}
 assert.ok(rests>=3&&rests<=5);
});
test('recipes are finite for every instrument',()=>{
 for(const i of Object.keys(INSTRUMENTS)){const r=instrumentRecipe(i,60,1,.8);assert.ok(r.length>0);for(const p of r){assert.ok(Number.isFinite(p.f0)&&Number.isFinite(p.gain)&&p.gain>0&&p.dur>0);}}
});
const cam={x:0,z:0,yaw:0,dist:40};
const base={buildings:[],camps:[{team:0,x:10,z:0},{team:1,x:60,z:0},{team:2,x:500,z:0}],people:[],hour:21,ageOf:()=>0,stockOf:t=>t,cam,range:100};
test('gatherings: every society with a camp fire sings at night, far ones are not considered',()=>{
 const s=collectGatherings(base);assert.deepEqual(s.map(x=>x.team).sort(),[0,1]);assert.ok(s.every(x=>x.kind==='camp'&&x.level===0));
 assert.equal(s[0].stock===0||s[0].stock===1,true);
 assert.equal(collectGatherings({...base,hour:12}).length,0,'a working day with nobody about is silent');
 const crowd=[...Array(4)].map(()=>({team:0,x:10,z:1}));assert.equal(collectGatherings({...base,hour:12,people:crowd}).length,1,'people gathered at the fire make music by day');
});
test('gatherings: a built hearth replaces the camp fire and raises the level; halls count',()=>{
 const b=[{id:1,team:0,type:'hearth',x:12,z:0},{id:2,team:0,type:'potter',x:30,z:0},{id:3,team:1,type:'market',x:62,z:5}];
 const s=collectGatherings({...base,buildings:b});
 assert.ok(!s.some(x=>x.key==='camp0'));assert.ok(s.find(x=>x.key==='b1').level===2);
 assert.ok(s.some(x=>x.key==='camp1'&&x.level===0),'rival with no hearth still has its camp fire');
 assert.ok(s.some(x=>x.key==='b3'&&x.kind==='hall'));
 assert.ok(!s.some(x=>x.key==='b2'),'a pottery shelter is not a gathering place');
});
test('distance fade: loud near, quiet far, silent past range, thinner when the camera pulls back',()=>{
 const near=gatheringGain(5,0,40,0,1).gain,mid=gatheringGain(40,0,40,0,1).gain,far=gatheringGain(90,0,40,0,1).gain;
 assert.ok(near>mid&&mid>far&&far===0);assert.ok(gatheringGain(5,0,200,0,1).gain<near);assert.ok(gatheringGain(5,0,40,0,.3).gain<near);
 const sites=[{key:'a',team:0,x:5,z:0,strength:1,level:0,stock:0,age:0,kind:'camp'},{key:'b',team:0,x:50,z:0,strength:1,level:0,stock:0,age:0,kind:'camp'},{key:'c',team:0,x:95,z:0,strength:1,level:0,stock:0,age:0,kind:'camp'}];
 assert.deepEqual(audibleSites(sites,cam).map(a=>a.site.key),['a','b']);assert.equal(audibleSites(sites,cam,1).length,1);
 assert.equal(eveningFactor(12),0);assert.equal(eveningFactor(22),1);assert.ok(eveningFactor(17)>0&&eveningFactor(2)>0);
});
test('on in a plain New game; audio code never touches Math.random or the sim',()=>{
 assert.equal(FULL_HEARTHWILD_FLAGS.musicVersion,1);
 for(const f of ['src/scene/gatheringMusic.ts','src/game/gatheringPlayer.ts']){const t=readFileSync(new URL('../'+f,import.meta.url),'utf8');assert.ok(!/Math\.random|Date\.now/.test(t),f);}
 const pr=readFileSync(new URL('../src/game/audioProbe.ts',import.meta.url),'utf8');assert.ok(!/state\.rng|Math\.random|\.rand\(/.test(pr));
 assert.ok(LEVEL_RULES.length===7);
});
