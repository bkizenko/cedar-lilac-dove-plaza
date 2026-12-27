import test from 'node:test';import assert from 'node:assert/strict';
const {buildField,plainField,rosterOf,beginFight,outOfIt}=await import('../src/game/battleField.ts');
const {intoTheEnemy}=await import('../src/game/intoTheEnemy.ts');
const field=(place,enemy)=>{const s=plainField();s.place=place;s.enemy=enemy;const g=buildField(s);g.banner=()=>{};g.state.paused=false;return{g,s,r:rosterOf(g)};};
const all=(g,l)=>{g.clearSelect();for(const u of l)g.selectEntity(u,true);};
test('an army sent over the bridges into the enemy crosses and fights',()=>{
 const {g,s,r}=field('bridge','hold');beginFight(g,s);all(g,r.mine);g.issueMove(0,-30,false);
 assert.ok(r.mine.some(u=>u.order==='attackmove'),'they go in fighting');let over=0;
 for(let i=0;i<1200;i++){g.step(.05);over=Math.max(over,r.mine.filter(u=>u.hp>0&&u.z<-12).length);}
 assert.ok(over>=8,`only ${over} got across`);assert.ok(r.theirs.filter(u=>outOfIt(g,u)).length>5,'the enemy feels it');
});
test('a walk away from the enemy stays a walk',()=>{
 const {g,s,r}=field('field','hold');beginFight(g,s);for(let i=0;i<20;i++)g.step(.05);const z=r.mine.reduce((n,u)=>n+u.z,0)/r.mine.length,away=z+Math.sign(z-r.theirs[0].z)*30;
 assert.equal(intoTheEnemy(g,r.mine,0,away),false);assert.equal(intoTheEnemy(g,r.mine,r.theirs[0].x,r.theirs[0].z),true);
});
test('an enemy that holds its ground does not wait for ever',()=>{
 const {g,s,r}=field('field','hold');beginFight(g,s);const was=r.theirs.map(u=>u.z);for(let i=0;i<1400;i++)g.step(.05);
 const gone=r.theirs.filter((u,i)=>u.hp>0&&Math.abs(u.z-was[i])>10).length;assert.ok(gone>r.theirs.length*.3,`${gone} came`);
});
test('no village horn is blown in open country',()=>{
 const {g,s,r}=field('bridge','attack');beginFight(g,s);all(g,r.mine);g.issueAssault();let horn=0;for(let i=0;i<900;i++){g.step(.05);horn+=g.state.units.filter(u=>/Defense horn/.test(u.workReason||'')).length;}assert.equal(horn,0);
});
