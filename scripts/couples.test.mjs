// Owner, 2026-12-24: "Can only reproduce with men and women." A child is born to a married woman and man, both alive, of an age for it, who can meet; for every people the same.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {sexOf,couplesReady,makeMatches,kinship,nextParents,noCouple,familyLine,yearsOf,scarcerSex,goTogether} from '../src/game/couples.ts';
import {beginPregnancy} from '../src/game/healthRisk.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {LIFE_YEAR_SECONDS as Y} from '../src/game/calendarPacing.ts';
function village(team=0,women=4,men=4,age=25){const g=new Game();g.reset(77,21,{});g.enterIsland();const s=g.state;s.settlements=undefined;s.units=s.units.filter(u=>u.team!==team);const c=g.campOf(team),t=g.tribe(team);t.alive=true;
 if(!s.buildings.some(b=>b.team===team&&b.type==='townhall')){const b=g.makeBld('townhall',c.x,c.z,team);b.build=1;b.hp=b.maxHp;s.buildings.push(b);}for(let i=0;i<6;i++){const b=g.makeBld('house',c.x+20+i*8,c.z+20,team);b.build=1;b.hp=b.maxHp;s.buildings.push(b);}
 t.food=50000;t.foodLots={provisions:50000};const add=(sex,years=age)=>{const u=g.spawnUnit('worker',c.x+4,c.z+4,team);u.sex=sex;u.ageT=years*Y;u.homeHall=undefined;return u;};
 const w=Array.from({length:women},()=>add('f')),m=Array.from({length:men},()=>add('m'));return{g,s,t,team,add,w,m,birth:()=>{const n=s.units.length;for(let i=0;i<30&&s.units.length===n;i++)g.attemptBirth(t);return s.units.length>n?s.units.at(-1):null;}};}
for(const team of [0,1])test(`${team?'another people':'the player'}: a child has a living mother and father who are married; only women, only men, or people past the age have none`,()=>{
 const v=village(team),kid=v.birth();assert.ok(kid,noCouple(v.g,team));const [a,b]=kid.parents.map(id=>v.s.units.find(u=>u.id===id));assert.equal(sexOf(a),'f');assert.equal(sexOf(b),'m');assert.equal(a.mate,b.id);assert.equal(b.mate,a.id);assert.equal(a.team,team);
 for(const [w,m,age] of [[8,0,25],[0,8,25],[4,4,70]]){const x=village(team,w,m,age);assert.equal(x.birth(),null,`${w} women ${m} men of ${age}`);assert.ok(noCouple(x.g,team));assert.equal(x.t.food,50000,'no food is spent on a child that is not born');}
 const o=village(team,8,0);o.add('m');assert.ok(o.birth(),'one man who joins them changes it');
});
test('a man far away for years fathers no child; home again he does; a widow marries again',()=>{
 const v=village(0,1,1),[w]=v.w,[m]=v.m;makeMatches(v.g,0);assert.equal(couplesReady(v.g,0).length,1);m.expedition={food:5,water:5};m.x+=300;assert.equal(couplesReady(v.g,0).length,0);assert.equal(v.birth(),null);
 m.x-=300;delete m.expedition;assert.equal(couplesReady(v.g,0).length,1);m.hp=0;v.s.units=v.s.units.filter(u=>u!==m);assert.equal(couplesReady(v.g,0).length,0);assert.match(familyLine(v.g,w),/widowed/);const n=v.add('m',30);makeMatches(v.g,0);assert.equal(w.mate,n.id);
});
test('no marriage between near kin; cousins only when nobody else is there',()=>{
 const v=village(0,1,1),[w]=v.w,[m]=v.m;w.parents=[900,901];m.parents=[900,902];w.ageT=m.ageT=8*Y;const by=()=>new Map(v.s.units.map(u=>[u.id,u]));assert.equal(kinship(w,m,by()),2);assert.equal(makeMatches(v.g,0),0);
 const A=v.add('f',80),B=v.add('m',80);A.parents=[950,951];B.parents=[950,951];w.parents=[A.id,903];m.parents=[B.id,904];assert.equal(kinship(w,m,by()),1);
 const other=v.add('m',25);makeMatches(v.g,0);assert.equal(w.mate,other.id,'somebody from outside the family first');delete w.mate;v.s.units=v.s.units.filter(u=>u!==other);makeMatches(v.g,0);assert.equal(w.mate,m.id);
});
test('starting parties of every people are mixed, on many seeds',()=>{
 for(const seed of [1,2,3,4,5,6]){const g=new Game();g.reset(seed,21,{});g.enterIsland();for(const t of g.state.tribes.filter(t=>t.alive&&t.id!==3)){const u=g.state.units.filter(u=>u.team===t.id&&u.hp>0),f=u.filter(u=>sexOf(u)==='f').length;assert.ok(u.length<2||Math.abs(2*f-u.length)<=1,`seed ${seed} people ${t.id}: ${f} women of ${u.length}`);}
  assert.equal(scarcerSex(g.state.units.filter(u=>u.team===0&&sexOf(u)==='f'),0,5),'m');}
});
test('older saves: everybody becomes a woman or a man, parents of one child are its mother and father, half and half, and it is stable',()=>{
 const v=village(0,5,5),kid=v.birth();assert.ok(kid);const raw=encodeGame(v.g);for(const u of raw.state.units){delete u.sex;delete u.mate;}const a=decodeGame(structuredClone(raw)),b=decodeGame(structuredClone(raw));
 const grown=a.state.units.filter(u=>u.team===0&&u.maturesAt===undefined),f=grown.filter(u=>u.sex==='f').length;assert.ok(Math.abs(2*f-grown.length)<=2,`${f} of ${grown.length}`);
 const c=a.state.units.find(u=>u.id===kid.id),[p,q]=c.parents.map(id=>a.state.units.find(u=>u.id===id));assert.notEqual(p.sex,q.sex);assert.equal(p.mate,q.id);assert.deepEqual(a.state.units.map(u=>u.sex),b.state.units.map(u=>u.sex));assert.deepEqual(decodeGame(encodeGame(a)).state.units.map(u=>[u.sex,u.mate]),a.state.units.map(u=>[u.sex,u.mate]));
});
test('she who is with child is a married woman, and bears that child',()=>{
 const v=village(0);beginPregnancy(v.g,0,60);const m=v.s.units.find(u=>u.pregnantUntil!==undefined);assert.ok(m&&sexOf(m)==='f'&&m.mate!==undefined);assert.ok(yearsOf(m)<45);const kid=v.birth();assert.equal(kid.parents[0],m.id);assert.equal(m.pregnantUntil,undefined);
 assert.notEqual(nextParents(v.g,0)?.mother.id,m.id,'not again at once');
});
test('a party that goes to live elsewhere has women and men, and couples are not torn apart',()=>{
 const v=village(0,4,4);makeMatches(v.g,0,9);const all=[...v.w,...v.m];for(const n of [2,3,4,6]){const p=goTogether(all,n);assert.equal(p.length,n);assert.ok(new Set(p.map(sexOf)).size===2,`${n}`);if(n%2===0)for(const u of p)assert.ok(p.some(x=>x.id===u.mate),'with husband or wife');}
 for(const u of all)delete u.mate;assert.equal(new Set(goTogether(all,3).map(sexOf)).size,2,'nobody married: still mixed');assert.equal(goTogether(v.w,3).length,3,'only women there are');
});
