import test from 'node:test';
import assert from 'node:assert/strict';
import {beginFight,buildField,kindsAt,plainField,rosterOf} from '../src/game/battleField.ts';
import {formationOf} from '../src/game/combatDoctrine.ts';
import {formUp} from '../src/game/formUp.ts';
import {FORMATION_PROFILES,paceWord} from '../src/game/formations.ts';
import {ridingOut} from '../src/game/charge.ts';
import {clickCompany} from '../src/game/company/pick.ts';

const field=(mine,theirs,skills=[2,2],enemy='still')=>{const s=plainField();s.age=3;s.enemy=enemy;s.armies[0]={groups:mine,skill:skills[0]};s.armies[1]={groups:theirs,skill:skills[1]};const g=buildField(s);g.banner=()=>{};return{g,s,r:rosterOf(g)};};
const run=(g,s,each=()=>{})=>{for(let i=0;i<s*10;i++){g.step(.1);each(i);}};
const pick=(g,l)=>{g.clearSelect();for(const u of l)g.selectEntity(u,true);};
const G=(type,count)=>({type,count}),lost=l=>l.reduce((n,u)=>n+1-Math.max(0,u.hp)/u.maxHp,0)/l.length;

test('horsemen can be picked from the age that had them, and stand as a company of their own beside the foot',()=>{
 assert.ok(!kindsAt(1).includes('lightHorse'));assert.ok(kindsAt(2).includes('lightHorse')&&!kindsAt(2).includes('lancer'));assert.ok(kindsAt(3).includes('lancer'));
 const {g,r}=field([G('spearman',16),G('lancer',8)],[G('spearman',8)]),h=r.mine.filter(u=>u.horse==='lancer'),f=r.mine.filter(u=>!u.horse);assert.equal(h.length,8);assert.ok(h.every(u=>u.type==='cavalry'));
 const a=new Set(h.map(u=>formationOf(g,u)?.id)),b=new Set(f.map(u=>formationOf(g,u)?.id));assert.equal(a.size,1);assert.ok(![...a].some(i=>b.has(i)));assert.equal(formationOf(g,h[0]).kind,'wedge');
});
test('one click takes the whole company, a second that one alone, a third lets go; shift adds a company',()=>{
 const {g,r}=field([G('spearman',16),G('lancer',8)],[G('spearman',8)]),h=r.mine.filter(u=>u.horse),f=r.mine.filter(u=>!u.horse);g.clearSelect();
 assert.equal(clickCompany(g,r.theirs[0],false),null);let ids=clickCompany(g,h[2],false);assert.deepEqual([...ids].sort(),h.map(u=>u.id).sort());pick(g,h);assert.equal(clickCompany(g,h[2],false).length,8,'in a battle a click never picks a company apart');g.fieldOnly=false;assert.deepEqual(clickCompany(g,h[2],false),[h[2].id]);
 assert.equal(clickCompany(g,f[0],true).length,24);pick(g,[h[2]]);assert.deepEqual(clickCompany(g,h[2],false),[]);
});
test('open order marches faster than a line, a line faster than a shield wall, and the button says so in a word',()=>{
 const pace={};for(const kind of ['loose','line','shieldWall']){const {g,r}=field([G('spearman',16)],[G('spearman',4)]);for(const u of r.theirs)u.hp=0;pick(g,r.mine);formUp(g,r.mine,kind);run(g,7);const z=()=>r.mine.reduce((n,u)=>n+u.z,0)/16;g.issueMove(r.mine[0].x,r.mine[0].z-60);run(g,1);const a=z();run(g,4);pace[kind]=(a-z())/4; // they set off at once and the open order is there after six seconds: watch them on the way
 }
 assert.ok(pace.loose>pace.line*1.15&&pace.line>pace.shieldWall*1.15,JSON.stringify(pace));
 assert.deepEqual(['shieldWall','line','loose','column'].map(k=>paceWord(FORMATION_PROFILES[k].pace)),['Slow','Steady','Fast','Fast']);
});
test('horse rides down archers but not steady spears, and wheels off to charge again',()=>{
 const fight=(foe,skill)=>{let a=0,b=0,out=0;for(let k=0;k<3;k++){const {g,r}=field([G('lancer',12)],[G(foe,16)],[2,skill]);pick(g,r.mine);g.issueAssault();run(g,30,()=>{out+=r.mine.filter(u=>ridingOut(g,u)).length;});a+=lost(r.mine)/3;b+=(lost(r.theirs)+r.theirs.filter(u=>u.rout&&u.hp>0).length/16*.5)/3;}return{a,b,out};};
 const bows=fight('archer',1),spears=fight('spearman',4);assert.ok(bows.b>bows.a*1.5,'archers '+JSON.stringify(bows));assert.ok(spears.a>spears.b,'spears '+JSON.stringify(spears));assert.ok(spears.out+bows.out>20);
});
test('raw people who stand before a charge break sooner than the tried',()=>{
 const ran=skill=>{let n=0;for(let k=0;k<3;k++){const {g,r}=field([G('lancer',14)],[G('swordsman',14)],[3,skill]);pick(g,r.mine);g.issueAssault();run(g,20);n+=r.theirs.filter(u=>u.rout||u.hp<=0||u.prisoner).length;}return n/3;};
 const raw=ran(0),tried=ran(5);assert.ok(raw>tried+3,`raw ${raw} tried ${tried}`);
});
test('horse in its wedge rides, it does not crawl',()=>{
 const {g,r}=field([G('lancer',14)],[G('spearman',4)]);pick(g,r.mine);const z=()=>r.mine.reduce((n,u)=>n+u.z,0)/14;g.issueAssault();run(g,2);const a=z();run(g,3);assert.ok((a-z())/3>5,`${((a-z())/3).toFixed(1)} m/s`);
});
test('two companies told to attack keep two fronts side by side, for both peoples, and the horse goes round the end as a wedge',()=>{
 const army=[G('spearman',40),G('swordsman',20),G('archer',20),G('lightHorse',12)],{g,s,r}=field(army,army,[2,2],'attack');beginFight(g,s);pick(g,r.mine);g.issueAssault();
 const span=l=>{const x=l.filter(u=>u.range<8).map(u=>u.x);return[Math.min(...x),Math.max(...x)];};
 run(g,5);for(const l of [r.mine,r.theirs]){const foot=l.filter(u=>!u.horse&&u.hp>0),by=new Map();for(const u of foot){const f=formationOf(g,u);by.set(f.id,[...(by.get(f.id)??[]),u]);}
  assert.equal(by.size,2);const [a,b]=[...by.values()].map(span).sort((p,q)=>p[0]-q[0]);assert.ok(b[0]>a[1]-1,`they overlap: ${a} ${b}`);
  const f=[...by.keys()].map(id=>g.state.formations.find(q=>q.id===id).facing);assert.ok(Math.cos(f[0]-f[1])>.9,'one way to look: '+f);
  assert.equal(formationOf(g,l.find(u=>u.horse&&u.hp>0)).kind,'wedge');}
});
