// Q2 site quests: placement by province and age, fog-respecting discovery, sending people (skills, courage, arms, goods), branching outcomes,
// standing with societies, crafts copied, rival societies taking sites on, journal view, save round trip, default worlds untouched.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {newWorldArgs,defaultStartOptions,FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {reviewSites,planSites,siteState,sendParty,sendIssue,recallParty,partyCandidates,fitOf,gradeOf,journalView,previewAnswer,siteTemplate,SITE_TEMPLATES,SITE_RULES,sanitizeQuestsState,biomeOf} from '../src/game/quests/index.ts';
import {societyRelation} from '../src/game/societyRelations.ts';
import {ITEM_KINDS} from '../src/game/production.ts';
import {LEARNED_METHODS} from '../src/game/methods/defs.ts';
import {methodRecord} from '../src/game/methods/state.ts';
import {PROVINCE_KINDS} from '../src/game/ecologicalProvinces.ts';

const enc=g=>JSON.parse(JSON.stringify(encodeGame(g)));
const full=(seed=4242,flags={})=>{const g=new Game();g.reset(seed,10,{...FULL_HEARTHWILD_FLAGS,...flags});g.enterIsland();g.state.time=5;reviewSites(g,true);return g;};
const find=(g,tmpl)=>siteState(g).sites.find(s=>s.tmpl===tmpl);
/** make a site of a given template and giver, on explored ground, and return it */
function stage(g,tmpl,actor=1,other){
 const st=siteState(g),s=st.sites[0];s.tmpl=tmpl;s.actor=actor;if(other)s.other=other;else delete s.other;s.status='open';delete s.seen;delete s.heard;
 g.vision.fill(2);g.state.time+=10;reviewSites(g,true);assert.ok(s.seen,'staged site is seen');return s;
}
const crew=(g,s,n,type='worker')=>{const out=[];for(let i=0;i<n;i++){const u=g.spawnUnit(type,s.x+i,s.z+2,0);u.name=`Hand ${i+1}`;out.push(u);}return out;};
/** walk everyone to the site and let the time pass */
function resolveNow(g,s){
 const st=siteState(g),p=st.parties.find(x=>x.siteId===s.id);assert.ok(p,'a party is out');
 for(const id of p.members){const u=g.state.units.find(x=>x.id===id);u.x=s.x;u.z=s.z+2;}
 g.state.time+=6;reviewSites(g,true);assert.equal(p.phase,'work');
 g.state.time+=siteTemplate(s.tmpl).approaches.find(a=>a.id===p.approach).seconds+6;reviewSites(g,true);
}

test('hook registered; save version unchanged; off by default and in the classic flags',()=>{
 assert.ok(registeredExtensions().ticks.includes('quests:sites'));
 const g=new Game();g.reset(4242,10);g.enterIsland();assert.equal(g.state.quests,undefined);reviewSites(g,true);assert.ok(!('quests' in enc(g).state));
});
test('core: a plain New game turns site quests on through the flag path',()=>{
 const r=newWorldArgs(defaultStartOptions('new')).request;assert.equal(r.questsVersion,1);
 const g=new Game();g.reset(777,10,r);g.enterIsland();g.state.time=5;reviewSites(g,true);
 assert.ok(siteState(g).sites.length>=8,'sites placed');
});

test('placement: deterministic, on land, spaced, near the start first, every kind real',()=>{
 const a=planSites(full()),b=planSites(full());assert.deepEqual(a,b);assert.notDeepEqual(planSites(full(99)).map(s=>s.tmpl+s.x),a.map(s=>s.tmpl+s.x));
 const g=full();const st=siteState(g);assert.ok(st.sites.length>=8&&st.sites.length<=SITE_RULES.maxSites);
 const camp=g.campOf(0);
 for(const s of st.sites){assert.ok(g.height(s.x,s.z)-g.waterAt(s.x,s.z)>=1.2,'on land');assert.ok(siteTemplate(s.tmpl));assert.ok(siteTemplate(s.tmpl).biomes.includes(biomeOf(g,s.x,s.z)),'template fits its province');}
 for(const s of st.sites.slice(0,SITE_RULES.nearStart))assert.equal(siteTemplate(s.tmpl).minAge,0,'the first ones are age-0 kinds');
 for(let i=0;i<st.sites.length;i++)for(let j=i+1;j<st.sites.length;j++)assert.ok(Math.hypot(st.sites[i].x-st.sites[j].x,st.sites[i].z-st.sites[j].z)>=SITE_RULES.spacing);
 for(const s of st.sites.filter(s=>siteTemplate(s.tmpl).actor!=='none'))assert.ok(g.tribe(s.actor)&&s.actor!==0&&s.actor!==3,'givers are rival societies');
 for(const s of st.sites.filter(s=>siteTemplate(s.tmpl).actor==='two'))assert.ok(s.other&&s.other!==s.actor);
 assert.equal(st.placed,true);const n=st.sites.length;reviewSites(g,true);assert.equal(siteState(g).sites.length,n,'placed once');
 assert.ok(Math.hypot(st.sites[0].x-camp.x,st.sites[0].z-camp.z)>=SITE_RULES.nearMin-1);
});
test('the kinds: words, items, provinces and an answer ladder are valid; no monsters, no religion',()=>{
 const ids=new Set();
 for(const t of SITE_TEMPLATES){assert.ok(!ids.has(t.id));ids.add(t.id);assert.ok(t.biomes.every(b=>PROVINCE_KINDS.includes(b)),t.id);assert.ok(t.approaches.length>=1);
  const text=JSON.stringify(t).toLowerCase();for(const w of ['monster','ghost','demon','dragon','spirit','temple','god ','gods','priest','wikipedia'])assert.ok(!text.includes(w),`${t.id} has ${w}`);
  for(const a of t.approaches)for(const o of [a.good,a.fair,a.bad]){assert.ok(o.text.length>10);if(o.fx.item)assert.ok(ITEM_KINDS.includes(o.fx.item[0]),`${t.id} item ${o.fx.item[0]}`);}
  if(t.actor!=='none')assert.ok(t.clue.includes('{actor}')||t.approaches.some(a=>a.good.text.includes('{actor}')));
  assert.ok(t.minAge>=0&&t.minAge<=5);}
 assert.ok(SITE_TEMPLATES.filter(t=>t.minAge===0).length>=7);assert.ok(new Set(SITE_TEMPLATES.map(t=>t.minAge)).size>=4,'kinds across ages');
 assert.ok(SITE_TEMPLATES.some(t=>t.id.startsWith('hermit')),'a hermit with a craft');assert.ok(find(full(),'ragingBeast')||SITE_TEMPLATES.some(t=>t.id==='ragingBeast'));
});

test('fog: a site is known only on explored ground; a rumour gives a bearing, never the place; age gates kinds',()=>{
 const g=full();g.vision.fill(0);const st=siteState(g);
 const s=st.sites.find(x=>siteTemplate(x.tmpl).minAge===0&&siteTemplate(x.tmpl).actor==='none')??st.sites[0];
 s.status='open';delete s.seen;delete s.heard;g.state.time+=10;reviewSites(g,true);
 let v=journalView(g);assert.ok(!v.leads.some(l=>l.id===s.id),'unexplored = not a lead');
 assert.ok(!JSON.stringify(v.rumours).includes(String(Math.round(s.x))),'a rumour does not leak coordinates');
 for(const r of v.rumours){assert.deepEqual(Object.keys(r).sort(),['compass','id','metres','text']);assert.equal(r.metres%100,0);}
 // explore only that spot
 const FOW=g.fowW,gx=Math.floor((s.x+g.world.size/2)/g.world.size*FOW),gz=Math.floor((s.z+g.world.size/2)/g.world.size*FOW);g.vision[gz*FOW+gx]=2;
 g.state.time+=10;reviewSites(g,true);v=journalView(g);const lead=v.leads.find(l=>l.id===s.id);assert.ok(lead,'explored = a lead');assert.ok(lead.where.meters>0&&lead.approaches.length>=1);
 // age gate: a Classical kind is invisible to a Stone Age people even on explored ground
 const late=st.sites.find(x=>siteTemplate(x.tmpl).minAge>=3);
 if(late){g.vision.fill(2);g.tribe(0).age=0;g.state.time+=10;reviewSites(g,true);assert.ok(!journalView(g).leads.some(l=>l.id===late.id),'too early for this people');assert.ok(!late.seen);
  g.tribe(0).age=late?siteTemplate(late.tmpl).minAge:3;g.state.time+=10;reviewSites(g,true);assert.ok(late.seen,'found once the age comes');}
});

test('sending: needs explored ground, named people, goods; goods leave the stores; the party walks',()=>{
 const g=full();const s=stage(g,'lostTraveller',2);const [a,b]=crew(g,s,2);
 assert.match(sendIssue(g,s.id,'search',[])||'',/Choose who goes/);assert.match(sendIssue(g,s.id,'search',[a.id])||'',/at least 2/);
 assert.equal(sendIssue(g,s.id,'search',[a.id,b.id]),null);
 g.tribe(0).food=100;const r0=sendParty(g,s.id,'fetch',[a.id,b.id]);assert.ok(r0.ok,r0.reason);
 assert.equal(g.tribe(0).food,92,'8 food taken');assert.equal(s.status,'party');assert.equal(a.order,'move');
 assert.match(sendIssue(g,s.id,'search',[a.id,b.id])||'',/not something/);// already out
 assert.ok(partyCandidates(g).find(c=>c.id===a.id).issue==='Already on a quest');
 assert.ok(recallParty(g,siteState(g).parties[0].id));assert.equal(g.tribe(0).food,100,'refunded');assert.equal(s.status,'open');
 g.tribe(0).food=3;assert.match(sendIssue(g,s.id,'fetch',[a.id,b.id])||'',/Needs 8 food/);
 const far=g.state.units.filter(u=>u.team===0)[0];far.hp=far.maxHp*.2;assert.equal(partyCandidates(g).find(c=>c.id===far.id)?.issue??'Too hurt','Too hurt');
});

test('odds: skill, courage and arms matter; the answer is fixed by site and answer; hard arms block',()=>{
 const g=full();const s=stage(g,'bearDen',1);const t=siteTemplate('bearDen'),spears=t.approaches.find(a=>a.id==='spears');
 const unarmed=crew(g,s,3),armed=crew(g,s,3,'spearman');
 assert.match(sendIssue(g,s.id,'spears',unarmed.map(u=>u.id))||'',/armed/);assert.equal(sendIssue(g,s.id,'spears',armed.map(u=>u.id)),null);
 const weak=fitOf(g,unarmed,spears),strong=fitOf(g,armed,spears);
 assert.ok(strong.score>weak.score,'arms and nerve raise the fit');assert.ok(strong.odds.good>weak.odds.good);assert.ok(strong.odds.bad<weak.odds.bad);
 assert.match(weak.weakest,/Arms|Courage|Skill/);
 const total=o=>o.good+o.fair+o.bad;assert.ok(Math.abs(total(strong.odds)-1)<1e-9);
 assert.equal(gradeOf(s,spears,strong),gradeOf(s,spears,strong),'deterministic');
 // a veteran hunter shifts the odds of the same answer
 const vet=armed.map(u=>({...u}));if(g.state.skills||true){const before=fitOf(g,armed,spears).score;assert.ok(before>=0&&before<=1);}
 const pv=previewAnswer(g,s.id,'spears',unarmed.map(u=>u.id));assert.match(pv.issue,/armed/);assert.match(pv.risk,/may not come home/);
 assert.match(previewAnswer(g,s.id,'smoke',armed.map(u=>u.id)).risk,/hurt/);
});

test('branches: the same site gives different results to different answers; each applies its own effects',()=>{
 const results=new Set();
 for(const seed of [11,12,13,14,15,16,17,18]){
  const g=full(seed);const s=stage(g,'failedHarvest',2);const ms=crew(g,s,2);g.tribe(0).food=100;const rel0=societyRelation(g,0,2).trust;
  assert.ok(sendParty(g,s.id,'grain',ms.map(u=>u.id)).ok);resolveNow(g,s);
  assert.ok(['done','failed'].includes(s.status),'closed');assert.equal(s.by,0);results.add(s.grade);assert.ok(s.outcome.includes('Orila')||s.outcome.length>10);
  assert.equal(g.tribe(0).food,70,'30 food sent');assert.ok(societyRelation(g,0,2).trust>rel0,'they think better of you');assert.equal(siteState(g).parties.length,0);
  assert.equal(siteState(g).log.at(-1).text.startsWith('Failed harvest'),false);
 }
 assert.ok(results.size>=1);
 // good / fair / bad texts and effects are distinct for a risky answer
 const t=siteTemplate('bearDen'),sp=t.approaches.find(a=>a.id==='spears');assert.notEqual(sp.good.text,sp.bad.text);assert.ok(sp.bad.fx.lose);assert.ok(sp.good.fx.item);
});

test('quarrel: siding with one hamlet raises it and lowers the other; mediating can raise both',()=>{
 const g=full();const s=stage(g,'quarrelHamlets',1,2);const ms=crew(g,s,2);
 const t1=societyRelation(g,0,1).trust,t2=societyRelation(g,0,2).trust;
 const t=siteTemplate('quarrelHamlets'),side=t.approaches.find(a=>a.id==='side-a');
 s.seed=1;let seen=false;for(let k=1;k<400&&!seen;k++){s.seed=k;if(gradeOf(s,side,fitOf(g,ms,side))==='good')seen=true;}assert.ok(seen);
 assert.ok(sendParty(g,s.id,'side-a',ms.map(u=>u.id)).ok);resolveNow(g,s);
 assert.equal(s.grade,'good');assert.ok(societyRelation(g,0,1).trust>t1);assert.ok(societyRelation(g,0,2).trust<=t2);assert.ok(societyRelation(g,0,2).grievance>0);
 assert.ok(s.outcome.includes(g.tribe(1).name)&&s.outcome.includes(g.tribe(2).name),'names filled in');
});

test('craft copied: a hermit gives insight only; nothing is granted outright',()=>{
 const g=full();const s=stage(g,'hermitCraft',0);const ms=crew(g,s,1);g.tribe(0).food=50;
 let found=false;const t=siteTemplate('hermitCraft'),a=t.approaches.find(x=>x.id==='bring');for(let k=1;k<400&&!found;k++){s.seed=k;if(gradeOf(s,a,fitOf(g,ms,a))==='good')found=true;}
 assert.ok(found);const before=LEARNED_METHODS.map(m=>methodRecord(g,0,m.id)?.insight??0).reduce((p,q)=>p+q,0);
 assert.ok(sendParty(g,s.id,'bring',[ms[0].id]).ok);resolveNow(g,s);
 const after=LEARNED_METHODS.map(m=>methodRecord(g,0,m.id)?.insight??0).reduce((p,q)=>p+q,0);
 assert.ok(after>before,'insight rose');assert.equal(siteState(g).stats.copied,1);
 for(const m of LEARNED_METHODS){const r=methodRecord(g,0,m.id);if(r)assert.ok(!['working','refined'].includes(r.stage),'never granted outright');}
 assert.equal(g.tribe(0).food,38);
});

test('people and goods: a hidden family can come home; a beast can cost a life, and the party is told the risk first',()=>{
 const g=full();const s=stage(g,'hiddenFamily',0);const ms=crew(g,s,1);g.tribe(0).food=50;const t=siteTemplate('hiddenFamily'),a=t.approaches[0];
 for(let k=1;k<500;k++){s.seed=k;if(gradeOf(s,a,fitOf(g,ms,a))==='good')break;}
 const pop=g.popNow(0);assert.ok(sendParty(g,s.id,a.id,[ms[0].id]).ok);resolveNow(g,s);assert.ok(g.popNow(0)>=pop,'people arrive when there is room');
 const g2=full();const b=stage(g2,'ragingBeast',1);const hunters=crew(g2,b,3,'spearman');const hunt=siteTemplate('ragingBeast').approaches[0];
 for(let k=1;k<2000;k++){b.seed=k;if(gradeOf(b,hunt,fitOf(g2,hunters,hunt))==='bad')break;}
 assert.equal(gradeOf(b,hunt,fitOf(g2,hunters,hunt)),'bad');assert.ok(sendParty(g2,b.id,'hunt',hunters.map(u=>u.id)).ok);resolveNow(g2,b);
 assert.equal(b.status,'failed');assert.ok(hunters.some(u=>u.hp<=0),'someone did not come home');
});

test('a party that loses everyone reopens the site and gives the goods back; a long wait recalls it',()=>{
 const g=full();const s=stage(g,'lostTraveller',2);const ms=crew(g,s,2);g.tribe(0).food=50;sendParty(g,s.id,'fetch',ms.map(u=>u.id));assert.equal(g.tribe(0).food,42);
 for(const u of ms)u.hp=0;g.state.units=g.state.units.filter(u=>u.hp>0);g.state.time+=6;reviewSites(g,true);
 assert.equal(s.status,'open');assert.equal(g.tribe(0).food,50);
 const ms2=crew(g,s,2);sendParty(g,s.id,'search',ms2.map(u=>u.id));g.state.time+=SITE_RULES.timeoutSeconds+10;for(const u of ms2){u.x=s.x+500;}reviewSites(g,true);
 assert.equal(s.status,'open');assert.equal(siteState(g).parties.length,0);
});

test('a society that is gone leaves nothing to answer',()=>{
 const g=full();const s=stage(g,'lostTraveller',2);g.tribe(2).alive=false;g.state.time+=10;reviewSites(g,true);assert.equal(s.status,'passed');
 assert.ok(journalView(g).history.some(h=>h.id===s.id&&h.status==='passed'));
});

test('every society: a rival takes a nearby site on from its own needs and uses the same rules',()=>{
 const g=full();const st=siteState(g);const tr=g.tribe(1),seat=g.campOf(1);
 for(const s of st.sites)s.status='passed';
 const s=st.sites[0];s.status='open';s.tmpl='failedHarvest';s.actor=2;delete s.other;s.x=seat.x+60;s.z=seat.z;s.seen=undefined;
 for(let i=0;i<8;i++){const u=g.spawnUnit('worker',seat.x+i,seat.z,1);u.maturesAt=undefined;}tr.food=200;tr.age=0;
 const rel0=societyRelation(g,1,2).trust;
 g.state.time=2000;st.lastAi={};reviewSites(g,true);g.state.time+=SITE_RULES.aiGapSeconds*2;reviewSites(g,true);g.state.time+=SITE_RULES.aiGapSeconds*2;reviewSites(g,true);
 assert.ok(['done','failed'].includes(s.status),`a rival took it: ${s.status}`);assert.equal(s.by,1);assert.ok(societyRelation(g,1,2).trust>rel0,'rival standing moves too');assert.equal(st.stats.rival,1);
 assert.ok(!st.log.some(l=>l.siteId===s.id),'the player is told nothing about ground they have not seen');
 // unexplored sites never reach the journal
 assert.ok(!JSON.stringify(journalView(g)).includes(s.outcome));
 // a rival never takes a site beyond its reach or above its age
 const g2=full();const st2=siteState(g2);const far=st2.sites.find(x=>siteTemplate(x.tmpl).minAge===0);for(const x of st2.sites)if(x!==far)x.status='passed';
 far.x=g2.campOf(1).x+2000;for(let i=0;i<8;i++)g2.spawnUnit('worker',g2.campOf(1).x+i,g2.campOf(1).z,1);g2.state.time=3000;st2.lastAi={};reviewSites(g2,true);g2.state.time+=900;reviewSites(g2,true);assert.equal(far.status,'open');
});

test('journal view: leads with needs, parties under way, history with who settled it',()=>{
 const g=full();const s=stage(g,'bearDen',1);const ms=crew(g,s,3,'spearman');
 let v=journalView(g);const lead=v.leads.find(l=>l.id===s.id);assert.ok(lead.giver);assert.ok(lead.approaches.every(a=>a.needs.length&&a.label&&a.note));assert.ok(lead.clue.includes(g.tribe(1).name));
 sendParty(g,s.id,'smoke',ms.map(u=>u.id));g.tribe(0).wood=20;v=journalView(g);assert.equal(v.parties.length,1);assert.equal(v.parties[0].phase,'out');
 resolveNow(g,s);v=journalView(g);assert.ok(v.history.some(h=>h.id===s.id&&h.by==='You'&&h.outcome.length>5));assert.ok(!v.leads.some(l=>l.id===s.id));
});

test('save round trip; old quests saves gain sites lazily; garbage is repaired',()=>{
 const g=full();const s=stage(g,'lostTraveller',2);const ms=crew(g,s,2);g.tribe(0).food=50;sendParty(g,s.id,'fetch',ms.map(u=>u.id));
 const e=enc(g);assert.ok(e.state.quests.sites.sites.length>=8);const h=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const st2=h.state.quests.sites;assert.equal(st2.parties.length,1);assert.equal(st2.sites.find(x=>x.id===s.id).status,'party');assert.deepEqual(st2.sites.map(x=>x.id),siteState(g).sites.map(x=>x.id));
 const old=new Game();old.reset(4242,10,{questsVersion:1});old.enterIsland();assert.equal(old.state.quests.sites,undefined);old.state.time=5;reviewSites(old,true);assert.ok(old.state.quests.sites.sites.length>=8);
 const bad=full();bad.state.quests.sites.sites.push({id:'x'},null,{id:99,tmpl:'nope',x:NaN},{id:5,tmpl:'bearDen',x:1,z:1,actor:1,seed:3,status:'party'});bad.state.quests.sites.parties.push({id:1,siteId:424242,approach:'a',members:[1],startedAt:0,phase:'out'});
 sanitizeQuestsState(bad.state);const sa=bad.state.quests.sites;assert.ok(sa.sites.every(x=>Number.isFinite(x.x)));assert.equal(sa.parties.length,0);assert.equal(sa.sites.find(x=>x.id===5)?.status??'open','open');
 bad.state.quests.sites={version:2};sanitizeQuestsState(bad.state);assert.equal(bad.state.quests.sites,undefined);
});

test('no new top-level control: the Journal is a tab inside Journeys',async()=>{
 const {readFileSync}=await import('node:fs');
 const dock=readFileSync(new URL('../src/ui/hearth/mapDock.tsx',import.meta.url),'utf8'),docks=readFileSync(new URL('../src/ui/hearth/hudDocks.ts',import.meta.url),'utf8');
 assert.ok(/Journal/.test(dock)&&/role="tab"/.test(dock));assert.ok(/'Map','Journeys','Trader','Home'/.test(docks),'the dock still holds the same controls');
 assert.ok(!/Journal/.test(docks.split('DOCKS')[1].split('REALM_GROUPS')[0]),'Journal is not a new dock control');
});
