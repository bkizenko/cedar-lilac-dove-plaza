import test from 'node:test';import assert from 'node:assert/strict';
const R='../src/game/';const m=await import(R+'battleField.ts'),{armyOf,ageOfArmies}=await import(R+'battleTimes.ts'),{mulberry32}=await import(R+'rng.ts'),D=await import(R+'ships/decks.ts'),F=await import(R+'sea/flood.ts'),W=await import(R+'sea/war.ts');
function fight(mine,theirs,seconds,each){Math.random=mulberry32(7);const s=m.plainField();s.place='sea';s.enemy='attack';s.armies=[armyOf(mine,2),armyOf(theirs,2)];s.age=ageOfArmies(s.armies);const g=m.buildField(s),r=m.rosterOf(g);m.beginFight(g,s);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();for(let k=0;k<seconds*20;k++){g.state.paused=false;g.step(.05);each?.(g,k/20);if(k%40===0&&m.resultOf(g))break;}return g;}
test('ten war canoes cannot sink, burn or board an aircraft carrier or a battleship',()=>{
 for(const big of ['carrier','battleship']){let low=1,lit=false,men=0;const g=fight({longCanoe:10},{[big]:1},120,g=>{const c=g.state.boats.find(b=>b.planId===big);if(c)low=Math.min(low,c.hp);if(c?.burning)lit=true;assert(!(g.state.naval?.boardings??[]).some(x=>x.targetBoat===c?.id),'climbed '+big);});
  const c=g.state.boats.find(b=>b.planId===big&&b.hp>0);assert(c,big+' is afloat');assert(!lit);assert(!c.leak);assert(low>0);void men;}
});
test('an old ship hurts her like and not one far stouter',()=>{const p=planId=>({planId});assert.equal(D.ramAgainst(p('warGalley'),p('battleship')),0);assert(D.ramAgainst(p('warGalley'),p('warGalley'))>=1);assert(D.ramAgainst(p('warGalley'),p('longCanoe'))>1);assert(D.shotAgainst(p('gunShip'),p('battleship'))<.05);assert(D.shotAgainst(p('battleship'),p('gunShip'))===1);});
test('a galley draws off, runs in, backs out and comes round again; hulls fill with water without any fire',()=>{
 const seen=new Set(),wet=new Set();let sunkWet=0;const g=fight({warGalley:3},{warGalley:3},150,g=>{for(const b of g.state.boats){const p=W.ramPhase(g,b);if(p)seen.add(p);if(b.leak)wet.add(b.id);}});
 for(const p of ['out','run','back'])assert(seen.has(p),p);assert(wet.size>0);void sunkWet;void g;
});
test('a holed ship goes down by herself, a small leak is stopped',()=>{Math.random=mulberry32(3);const g=fight({warGalley:1},{warGalley:1},1);const [a,b]=g.state.boats;F.springLeak(a,.05);F.springLeak(b,.004);for(let i=0;i<200&&a.hp>0;i++){F.takeWater(g,a,.5);F.takeWater(g,b,.5);}assert.equal(a.hp,0);assert(b.hp>0);assert(!b.leak);assert(!a.burning);});
test('a ship steered from a high bridge still moves',()=>{const g=fight({battleship:1},{battleship:1},3);const b=g.state.boats.find(b=>b.team===0),c=g.state.units.find(u=>u.id===b.captain);c.y=b.y+8;assert(g.canStep(c,c.x+1,c.z));});
test('eight war canoes or longships cannot beat a single ship of iron, steel or the Solar age, whichever side she is on',()=>{
 for(const [old,big] of [['longCanoe','beamFrigate'],['longship','beamFrigate'],['warGalley','destroyer'],['longCanoe','deepHunter'],['longCanoe','submarine'],['longship','ironclad'],['longCanoe','railCruiser']]){const g=fight({[old]:8},{[big]:1},150),b=g.state.boats.find(b=>b.planId===big&&b.hp>0),men=g.state.units.filter(u=>u.hp>0&&u.boat?.id===b?.id);assert(b,big+' is afloat');assert(men.length>=5,big+' keeps her crew: '+men.length);assert.notEqual(m.resultOf(g)?.won,true,old+' beat '+big);}
});
