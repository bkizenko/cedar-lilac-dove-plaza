import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,beginFight,rosterOf,plainTune,kindsAt} from '../src/game/battleField.ts';
import {TIMES,readyOf,armyOf} from '../src/game/battleTimes.ts';import {gunOfAge,takeGun} from '../src/game/arms/firearms.ts';
import {sunBladeOf,throughSteel,HEAVY} from '../src/game/arms/heavy.ts';
const field=(age,mine,theirs,{fight=true}={})=>{const set={place:'field',age,bold:1,enemy:'attack',tune:plainTune(),armies:[{skill:2,groups:mine},{skill:2,groups:theirs}]},g=buildField(set);if(fight)beginFight(g,set);const r=rosterOf(g);if(fight){g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();}return{g,r};};
const run=(g,s)=>{for(let i=0;i<s*10;i++)g.step(.1);assert.deepEqual(g.simulationErrors,[]);};
const K=(type,count)=>({type,count}),up=l=>l.filter(u=>u.hp>0&&!u.rout&&!u.prisoner&&!u.withdraw).length;
test('steel turns bullets and blades; rockets, beams and shells go in',()=>{const {g,r}=field(8,[K('boltRifle',4),K('swordsman',2)],[K('tank',1)],{fight:false}),t=r.theirs.find(u=>u.type==='tank'),[rifle]=r.mine.filter(u=>u.firearm),blade=r.mine.find(u=>u.type==='swordsman');
 assert.ok(t);assert.ok(throughSteel(g,rifle,t,100)<2);assert.ok(throughSteel(g,blade,t,100)<2);assert.equal(throughSteel(g,undefined,t,100),100);assert.equal(throughSteel(g,rifle,blade,100),100);
 takeGun(rifle,'beamRifle',8);assert.equal(throughSteel(g,rifle,t,100),100*HEAVY.beam);});
test('three tanks break riflemen who have nothing against them; with rockets among them the tanks burn',()=>{
 const a=field(8,[K('boltRifle',30)],[K('tank',3)]);run(a.g,60);const b=field(8,[K('boltRifle',24),K('rocketLauncher',8)],[K('tank',3)]);run(b.g,60);
 const alive=f=>f.r.theirs.filter(u=>u.type==='tank'&&u.hp>0).length;assert.equal(alive(a),3);assert.ok(alive(b)<3,'rockets: '+alive(b));assert.ok(a.r.mine.filter(u=>u.hp<=0).length>=8,'dead '+a.r.mine.filter(u=>u.hp<=0).length);
});
test('beams reach farther and kill more than bolt rifles; the light blade beats the steel one',()=>{
 const a=field(10,[K('beamRifle',24)],[K('boltRifle',24)]);run(a.g,45);assert.ok(up(a.r.mine)>up(a.r.theirs),up(a.r.mine)+'v'+up(a.r.theirs));
 const {g,r}=field(10,[K('swordsman',4)],[K('swordsman',4)],{fight:false});assert.ok(r.mine.filter(u=>u.type==='swordsman').every(u=>sunBladeOf(g,u)));const u=r.mine.find(u=>u.type==='swordsman'),o=r.theirs[0];assert.equal(throughSteel(g,u,o,10),17);g.tribe(0).age=9;assert.ok(!sunBladeOf(g,u));
});
test('every time offers what its age makes, and both sides fight it out',()=>{const solar=TIMES.findIndex(t=>t.name==='Solar');assert.ok(solar>0);for(const t of TIMES){assert.equal(t.kinds.length,t.ready.length,t.name);if(t.age)for(const k of t.kinds)assert.ok(kindsAt(t.age).includes(k),t.name+' '+k);}
 const guns=new Set(Array.from({length:40},(_,i)=>gunOfAge('rifleman',10,i)));assert.ok(guns.has('beamRifle')&&guns.has('rocketLauncher'));
 const army=armyOf(readyOf(solar),2),{g,r}=field(10,army.groups,army.groups);run(g,40);assert.ok([...r.mine,...r.theirs].some(u=>u.hp<=0));
});
