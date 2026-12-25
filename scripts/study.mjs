/** One world, watched without pictures. Every year one line for every people, and a line for everything that happened. Observation only.
 *  args: seed years arm(think|random|idle) out.jsonl [wallMinutes] [yearSeconds]
 *  arm: how rivals choose. "random" and "idle" are the controls: if thinking does not beat them in the same world, it is not thinking. */
import {appendFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {calendar} from '../src/game/settlement.ts';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {deathCauseOf} from '../src/game/deathCause.ts';
import {habitatAt,soilQuality} from '../src/game/ecology.ts';
import {offerOf} from '../src/game/strategy/land.ts';
import {STUDY} from '../src/game/strategy/brain.ts';
import {acts} from '../src/game/strategy/imagine.ts';
import {unrestOf,rulerOf} from '../src/game/rulersRuntime.ts';
import {societyRelation,HOSTILITY} from '../src/game/societyRelations.ts';
import {assessInvasion} from '../src/game/rivalInvasion.ts';
import {PEACE_LOG} from '../src/game/campaign/terms.ts';
import {bandsOf,bandStrength} from '../src/game/bands/state.ts';
import {ringStatus} from '../src/game/mind/runtime.ts';
import {foresightOf,witOf} from '../src/game/mind/ahead.ts';
const [a0,a1,arm='think',out='/dev/stdout',a4='600',a5='600',level='normal']=process.argv.slice(2),seed=+a0,years=+a1,wall=+a4*6e4,Y=+a5;
const own=mulberry32(seed^0x5bd1e995);if(arm==='random')STUDY.choose=w=>{const l=acts(w,0);return Array.from({length:4},()=>l[Math.floor(own()*l.length)]);};if(arm==='idle')STUDY.choose=()=>[{v:'rest',to:-1}];
Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:level,yearLength:Y})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,outerIslesVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};Object.assign(g.state,{speed:512,paused:false});
if(out!=='/dev/stdout')writeFileSync(out,'');let buf='';const put=o=>{buf+=JSON.stringify({seed,arm,...o})+'\n';},flush=()=>{if(buf)appendFileSync(out,buf);buf='';},at=()=>+(g.state.time/Y).toFixed(2),nm=t=>g.tribe(t)?.name??String(t),t0=performance.now();
// the herds as they are: head by kind, how many were seen out at grass this year, their keepers, and who still lies wounded
const outside=new Map(),herdNow=T=>{const S=g.state,head={};for(const a of S.livestock??[])if(a.team===T&&a.hp>0)head[a.species]=(head[a.species]??0)+1;const h=S.rivalCompetence?.herds?.[String(T)],w=(S.injuries?.wounds??[]).filter(w=>S.units.some(u=>u.id===w.u&&u.team===T));const o={head,counted:h?h.goat+h.sheep+(h.pig??0):undefined,out:outside.get(T)??0,keepers:S.units.filter(u=>u.team===T&&u.hp>0&&(u.husbandryWork||u.herdWork)).length,wounds:w.length,old:w.filter(w=>S.time-w.at>Y/2).length,weak:S.units.filter(u=>u.team===T&&u.hp>0&&u.hp<u.maxHp*.5).length,wild:T===0?S.wildlife.reduce((o,a)=>{if(a.hp>0&&/goat|sheep|horse|cattle|donkey|ox|boar/.test(a.species))o[a.species]=(o[a.species]??0)+1;return o;},{}):undefined};outside.delete(T);return o;};
const trim=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?Math.round(v*100)/100:v)),sawAt=new Map(),rulers=new Map(),C=new Map(),of=t=>{let c=C.get(t);if(!c)C.set(t,c={came:0,died:{},trades:0,ok:0,failed:0});return c;},halls=new Map(),deeds=new Map(),alive=new Set(),wars=new Set(),done=new Set(),tools=new Map();let next=Y,ended='years';
// every person: born, worked at, carried, wore, died. Every good: how much came in and went out. Every offer: asked, refused why, delivered.
const life=new Map(),flow=new Map(),work=new Map(),offers=new Map(),stock=new Map(),add=(m,t,k,n)=>{let o=m.get(t);if(!o)m.set(t,o={});o[k]=(o[k]??0)+n;},goodsOf=t=>{const o={};for(const k of ['wood','stone','copper','iron','food'])o[k]=t[k]||0;for(const [k,n] of Object.entries(t.items??{}))if(typeof n==='number')o[k]=n;return o;};
const near=(s,u)=>{let b='',d=64;for(const o of s.units)if(o.team!==u.team&&o.hp>0){const q=(o.x-u.x)**2+(o.z-u.z)**2;if(q<d){d=q;b='people of '+nm(o.team);}}for(const a of s.wildlife??[])if(a.hp>0){const q=(a.x-u.x)**2+(a.z-u.z)**2;if(q<d){d=q;b=a.kind??a.species??'animal';}}return b;};
const obit=(s,u,how)=>{const L=life.get(u.id);if(!L)return;life.delete(u.id);const tot=Object.values(L.did).reduce((a,b)=>a+b,0)||1;put({e:'life',id:u.id,t:u.team,came:L.came,born:L.born,y:at(),how,near:how==='gone'?undefined:near(s,u),type:u.type,parents:u.parents,skills:trim(u.skills??{}),did:Object.fromEntries(Object.entries(L.did).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,n])=>[k,+(n/tot).toFixed(2)])),tools:L.tools});};
// lessons from the real game: the world as each ruler saw it every half year, and each choice with what it hoped for. scripts/train-instinct can learn from these.
STUDY.watch=(t,w)=>{const h=Math.floor(g.state.time/(Y/2));if(sawAt.get(t)!==h){sawAt.set(t,h);put({e:'saw',h,t,w:trim(w)});}};STUDY.chose=(t,w,heart,acts,hope)=>put({e:'chose',y:at(),t,heart:trim(heart),acts,hope:+hope.toFixed(3),w:trim(w)});
for(const t of g.state.tribes)if(t&&t.id!==3&&t.alive){const c=g.campOf(t.id);put({e:'home',t:t.id,who:t.name,land:trim({...offerOf(g,t.id,c,c,'copper',()=>true),...(({crops,name,kind})=>({crops,name,kind}))(habitatAt(g,c.x,c.z)),soil:soilQuality(g,c.x,c.z)})});}
// every war: who became whose enemy and what in the game did it; each campaign from its first scout to its end, with what it cost; and, twice a year, why each people is not at war.
PEACE_LOG.made=(q,s)=>put({e:'treaty',y:at(),who:nm(q.to),from:nm(q.from),terms:Object.keys(q).filter(k=>['pay','tribute','town'].includes(k)).join('+')||'stop',stood:+s.toFixed(2)});
HOSTILITY.seen=(a,b)=>put({e:'enemies',y:at(),t:a,who:nm(a),other:nm(b),by:(new Error().stack??'').split('\n').slice(2,9).map(l=>/at (?:Module\.|_?Game\.)?([\w.$]+) .*\/([\w-]+)\.ts/.exec(l)).filter(Boolean).map(m=>m[2]+'.'+m[1]).filter(x=>!/societyRelations/.test(x)).slice(0,4)});
const campaigns=new Map();let asked=0;
function wars2(s,before,now){
 for(const c of s.rivalInvasion?.campaigns??[]){let w=campaigns.get(c.id);if(!w)campaigns.set(c.id,w={phase:'',lost:0,killed:0,walls:0,hp:0});
  if(['marching','siege'].includes(c.phase))for(const [id,u] of before)if(!now.has(id)&&u.hp<=0){if(c.armyIds.includes(id))w.lost++;else if(u.team===c.target)w.killed++;}
  if(w.phase!==c.phase){w.phase=c.phase;const forts=s.buildings.filter(b=>b.team===c.target&&b.hp>0&&['palisade','stonewall','gate'].includes(b.type)&&Math.hypot(b.x-c.x,b.z-c.z)<90).length;
   put({e:'campaign',y:at(),id:c.id,t:c.team,who:nm(c.team),to:nm(c.target),player:c.target===0||c.team===0||undefined,phase:c.phase,reason:c.reason,aim:c.aim??s.units.find(u=>c.armyIds.includes(u.id)&&u.townGoal)?.townGoal,army:c.initialArmy||undefined,left:c.armyIds.length?s.units.filter(u=>c.armyIds.includes(u.id)&&u.hp>0).length:undefined,lost:w.lost||undefined,killed:w.killed||undefined,forts:forts||undefined,survey:c.survey&&trim(c.survey),mine:s.units.filter(u=>u.team===c.team&&u.hp>0&&(u.militia||!['worker','leader'].includes(u.type))).length,theirs:s.units.filter(u=>u.team===c.target&&u.hp>0&&(u.militia||!['worker','leader'].includes(u.type))).length,outcome:c.outcome,engines:(s.siege?.devices??[]).filter(d=>d.team===c.team&&d.hp>0).map(d=>d.kind)});}}
 if(s.time>=asked){asked=s.time+Y/2;for(const t of s.tribes)if(t?.alive&&t.id!==3){const a=assessInvasion(g,t.id);put({e:'assess',y:at(),t:t.id,blocked:a.blocked,choice:a.choice?.target,considered:a.considered.map(x=>[x.target,x.why])});}}
}
// the player's larder, four times a year: what every pair of hands really did, the state of every field, what came in from where; and one save when the stores first run low, to open and look.
// walls: how much of every town's line is closed, and since when; what the people looks forward to and why; how it stands with each neighbour.
const fortOf=t=>{const m=g.state.mind?.teams?.[t];if(!m)return;const row=w=>w?.ring?trim({closed:ringStatus(g,t,w.ring).closed,cells:w.ring.cells.length,begun:!!w.ring.started,shut:w.ring.closedAt!==undefined?+(w.ring.closedAt/Y).toFixed(1):undefined,alarm:w.alarmAt!==undefined?+(w.alarmAt/Y).toFixed(1):undefined}):undefined;return[row(m),...Object.values(m.towns??{}).map(row)].filter(Boolean);};
const lookOf=t=>{const f=foresightOf(g,t);return f?{line:f.line,plan:f.plan.map(p=>p.work.kind+' '+p.gain.toFixed(1)+' '+p.for),learned:trim(g.state.mind.teams[t].ahead?.people??{}),hunger:trim(f.idle.seasons.map(s=>s.pain.hunger)),mouths:trim(f.ahead.seasons.map(s=>s.mouths))}:undefined;};
const tiesOf=t=>g.state.tribes.filter(o=>o&&o.id!==t&&o.id!==3&&o.alive).map(o=>{const r=societyRelation(g,t,o.id);return trim({to:o.id,known:r.known,trust:r.trust,grievance:r.grievance,foe:!!r.hostile});});
// raids: every time armed strangers come within 60 m of a hall, who came, how many, whether the wall was closed, and who lay dead when it was over.
const raids=new Map();let raidLook=0;
function watchRaids(s){if(s.time<raidLook)return;raidLook=s.time+5;
 for(const h of s.buildings){if(h.type!=='townhall'||h.hp<=0||h.team===3||!g.tribe(h.team)?.alive)continue;let n=0,by=-1;for(const u of s.units)if(u.hp>0&&u.team!==h.team&&!u.prisoner&&!u.visit&&!u.envoy&&u.type!=='worker'&&u.type!=='leader'&&Math.hypot(u.x-h.x,u.z-h.z)<60&&g.isFoe(h.team,u.team)){n++;by=u.team;}
  const r=raids.get(h.id);if(n){const pop=g.popNow(h.team);if(!r)raids.set(h.id,{from:s.time,last:s.time,most:n,by,pop,t:h.team,food:g.tribe(h.team).food,closed:fortOf(h.team)?.[0]?.closed??0});else{r.last=s.time;r.most=Math.max(r.most,n);}}
  else if(r&&s.time-r.last>40){raids.delete(h.id);put({e:'raid',y:+(r.from/Y).toFixed(2),t:r.t,who:nm(r.t),by:nm(r.by),men:r.most,seconds:Math.round(r.last-r.from),closed:r.closed,people:[r.pop,g.popNow(r.t)],food:[Math.round(r.food),Math.round(g.tribe(r.t).food)],hall:h.team===r.t&&h.hp>0});}}}
// a save is only worth something if the game opens it again: try, at the end of every world as well
const opened=()=>{const text=JSON.stringify(encodeGame(g));try{decodeGame(JSON.parse(text));}catch(err){put({e:'save refused',y:at(),text:String(err).slice(0,300)});}return text;};
const spent={},got={},carried=new Map();let span=0,nextLook=0,kept=0;
function larder(s,dt){const us=s.units.filter(u=>u.team===0&&u.hp>0);span+=dt;
 for(const u of us){const n=u.node,k=u.productionProjectId?'craft':n?.type==='farm'?'field':u.order==='gather'?'g-'+(u.job??'?')+':'+(n?.kind??n?.species??n?.type??''):u.order+':'+String(u.workReason??'').replace(/[0-9%·].*/,'').slice(0,40);spent[k]=(spent[k]??0)+dt;
  const c=u.carry||0,kind=u.carryType??u.carryKind??'',was=carried.get(u.id);if(was&&was.c>0&&c===0&&/food|grain|meat|fish/i.test(was.kind)){got[was.from]=(got[was.from]??0)+was.c;}if(c>0)carried.set(u.id,{c,kind,from:was?.c>0&&n===null?was.from:n?.type==='farm'?'field':n?.kind??n?.species??n?.type??was?.from??'?'});else carried.delete(u.id);}
 if(s.time<nextLook)return;nextLook=s.time+Y/4;const t=g.tribe(0),r=reserveSeconds(g,0),top=o=>trim(Object.fromEntries(Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,16).map(([k,v])=>[k,v])));
 put({e:'larder',y:at(),phase:calendar(g).phase,pop:us.length,kids:us.filter(u=>u.maturesAt>s.time).length,food:Math.round(t.food),seeds:Math.round(t.seeds||0),reserve:Math.round(r),hands:top(Object.fromEntries(Object.entries(spent).map(([k,v])=>[k,v/Math.max(1e-9,span)]))),brought:top(got),fields:s.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0).map(b=>trim({b:b.build,soil:b.soil??b.fertility,...(b.crop??{}),type:b.cropType}))});
 for(const o of [spent,got])for(const k in o)delete o[k];span=0;
 if(kept<2&&us.length>14&&r<(kept?70:160)&&s.time>2.5*Y){kept++;try{put({e:'save',y:at(),reserve:Math.round(r),gz:gzipSync(opened(),{level:9}).toString('base64')});}catch(err){put({e:'save refused',y:at(),text:String(err).slice(0,300)});}}}
// raiders: who sets out against which town and how it ends, and every bargain
import {toolArm} from '../src/game/toolWeapons.ts';
const onRoad=new Map(),paidNow=new Map();let lookAt=0;
// what the attacked do: who stands and with what, who hides, what becomes of the walls
function watchRaid(s){if(s.time<lookAt)return;lookAt=s.time+1;for(const [id,c] of onRoad){if(['talk','land'].includes(c.aim))continue;const band=s.units.filter(u=>u.raiderBand===id&&u.hp>0&&!u.prisoner),here=band.filter(u=>u.frontierArrival?.phase==='raid'&&u.seaRaid?.phase==='raid');
  for(const u of band)if(u.hp<u.maxHp*.9)c.hurt=(c.hurt??0)+0;if(!here.length)continue;const f=c.folk??=new Map(),walls=c.walls??=new Map();
  for(const v of s.units){if(v.team!==c.team||v.hp<=0||v.prisoner||v.maturesAt>s.time||!here.some(u=>(u.x-v.x)**2+(u.z-v.z)**2<40*40))continue;const o=f.get(v.id)??{};f.set(v.id,o);
    const t=v.target,hits=t?.kind==='unit'&&t.team===3&&(v.order==='attack'||v.order==='attackmove');if(hits){o.fought=1;const k=v.militia||v.type!=='worker'?'weapon':(toolArm(v)?.kind??'hands');if(k==='weapon'||!o.with||o.with==='hands')o.with=k;}if(v.shelterId!==undefined)o.hid=1;if(v.rout)o.ran=1;}
  for(const b of s.buildings)if(['palisade','gate','stonewall'].includes(b.type)&&b.team===c.team&&here.some(u=>(u.x-b.x)**2+(u.z-b.z)**2<60*60)){const w=walls.get(b.id)??{type:b.type,from:b.hp,b};walls.set(b.id,w);w.low=Math.min(w.low??b.hp,b.hp);if(here.some(u=>u.target===b))w.hit=1;if(s.fires?.burning.some(q=>q.bid===b.id))w.burnt=1;}
}}
const raidStory=c=>{const f=[...(c.folk??new Map()).values()],w=[...(c.walls??new Map()).values()];for(const x of w)if(x.b.hp<=0)x.low=0;const kinds={};for(const x of f)if(x.fought)kinds[x.with??'hands']=(kinds[x.with??'hands']??0)+1;return{near:f.length,fought:f.filter(x=>x.fought).length,with:kinds,hid:f.filter(x=>x.hid&&!x.fought).length,ran:f.filter(x=>x.ran).length,walls:w.length,struck:w.filter(x=>x.hit).length,struckWood:w.filter(x=>x.hit&&x.type!=='stonewall').length,burnt:w.filter(x=>x.burnt).length,down:w.filter(x=>x.hit&&x.low<=0).length};};
function raiders(s){for(const b of bandsOf(g)){const r=b.raid,o=onRoad.get(b.id);
  if(o&&o.r!==r){put({e:'raid home',y:at(),band:b.name,t:o.team,town:o.hall,capital:o.capital,aim:o.aim,sent:o.r.sent,back:o.r.home,got:Math.round(o.r.got),took:o.r.took,...raidStory(o)});onRoad.delete(b.id);}
  if(r){let c=onRoad.get(b.id);if(!c){const first=s.buildings.find(x=>x.type==='townhall'&&x.team===r.team&&x.hp>0)?.id;onRoad.set(b.id,c={r,team:r.team,hall:r.hall,capital:first===r.hall,aim:r.aim});put({e:'raid out',y:at(),band:b.name,t:r.team,who:nm(r.team),town:r.hall,capital:c.capital,aim:r.aim,sent:r.sent,by:r.by,sea:s.units.some(u=>u.raiderBand===b.id&&u.frontierArrival?.sea),people:bandStrength(g,b),offer:r.offer?.kind,demand:r.offer?.demand});}Object.assign(c,{sent:r.sent,home:r.home,got:Math.round(r.got),took:r.took});}
  for(const d of b.dealings){const k=b.id+':'+d.team;if((paidNow.get(k)??0)!==d.paid){paidNow.set(k,d.paid);put({e:'raiders paid',y:at(),band:b.name,t:d.team});}}
  for(const j of b.jobs){const k=b.id+':'+j.by+':'+j.until;if(!paidNow.has(k)){paidNow.set(k,1);put({e:'raiders hired',y:at(),band:b.name,by:j.by,against:j.against,price:Math.round(j.price)});}}}}
// what every pair of hands did, in every people, four times a year; and which pieces keep a nearly finished wall open, with one save to look at.
const busy=new Map();let busySpan=0,busyNext=Y/4,wallNext=0,wallSaves=0;const nearly=new Map();
function watchHands(s,dt){busySpan+=dt;for(const u of s.units){if(u.team===3||u.hp<=0||u.type==='leader'||u.maturesAt>s.time)continue;const n=u.node,k=u.productionProjectId?'craft:'+(s.production?.projects.find(p=>p.id===u.productionProjectId)?.recipe):n?.type==='farm'?'field':u.order==='gather'?'g-'+(u.job??'?')+':'+(n?.kind??n?.species??n?.type??''):u.order+':'+String(u.workReason??'').replace(/[0-9%·].*/,'').slice(0,40);let m=busy.get(u.team);if(!m)busy.set(u.team,m={});m[k]=(m[k]??0)+dt;}
 if(s.time>=busyNext){busyNext+=Y/4;for(const [t,m] of busy){const T=g.tribe(t);if(!T?.alive)continue;put({e:'hands',y:at(),t,pop:g.popNow(t),beds:g.popCap(t),food:Math.round(T.food),reserve:Math.round(reserveSeconds(g,t)),wood:Math.round(T.wood),stone:Math.round(T.stone),line:foresightOf(g,t)?.line,did:trim(Object.fromEntries(Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,18).map(([k,n])=>[k,n/busySpan])))});}busy.clear();busySpan=0;}
 if(s.time<wallNext)return;wallNext=s.time+30;
 for(const t of s.tribes){const r=t&&t.alive&&t.id!==3&&s.mind?.teams?.[t.id]?.ring;if(!r?.started)continue;const st=ringStatus(g,t.id,r),key=t.id+':'+r.cells.length;if(st.closed<.85||st.closed>=1){nearly.delete(t.id);continue;}
  const was=nearly.get(t.id);if(!was||was.closed!==st.closed||was.key!==key){nearly.set(t.id,{closed:st.closed,key,at:s.time});continue;}if(was.told||s.time-was.at<300)continue;was.told=true;
  const why={};for(const c of r.cells){if(c.k==='n')continue;const b=s.buildings.find(b=>b.team===t.id&&b.hp>0&&['palisade','stonewall','gate'].includes(b.type)&&Math.round(b.x/4)===Math.round(c.x/4)&&Math.round(b.z/4)===Math.round(c.z/4));if(b&&g.finished(b))continue;const w=c.k+': '+(b?`site at ${Math.round((b.build||0)*100)}%${b.plannedCost?' unpaid':''}${b.sitePreparation&&!b.sitePreparation.completedAt?' clearing '+b.sitePreparation.resources.length:''} hands ${s.units.filter(u=>u.node===b||u.sitePreparationId===b.id).length}`:g.placementIssue(c.k==='g'?'gate':'palisade',c.x,c.z,t.id)??'free');why[w]=(why[w]??0)+1;}
  put({e:'wall stands open',y:at(),t:t.id,who:t.name,closed:+st.closed.toFixed(3),cells:r.cells.length,wood:Math.round(t.wood),reserve:Math.round(reserveSeconds(g,t.id)),pop:g.popNow(t.id),why,line:foresightOf(g,t.id)?.line});
  if(wallSaves<1){wallSaves++;try{put({e:'wall save',y:at(),t:t.id,gz:gzipSync(opened(),{level:9}).toString('base64')});}catch{}}}}
try{while(g.state.time<years*Y){
 if(performance.now()-t0>wall){ended='wall';break;}
 if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.state.paused=false;const before=new Map(g.state.units.map(u=>[u.id,u])),was=g.state.time;g.step(1/30);const s=g.state,now=new Set();
 larder(s,s.time-was);raiders(s);
  watchRaids(s);watchRaid(s);
 watchHands(s,s.time-was);
 if(Math.floor(s.time/5)!==Math.floor(was/5))for(const b of s.buildings)if(b.grazing?.phase==='grazing')outside.set(b.team,Math.max(outside.get(b.team)??0,b.grazing.animals.length));
 for(const u of s.units){now.add(u.id);if(!before.has(u.id)&&u.team!==3)of(u.team).came++;if(u.team===3||u.hp<=0)continue;let L=life.get(u.id);if(!L)life.set(u.id,L={came:at(),born:u.maturesAt!==undefined,did:{},tools:{}});const dt=s.time-was,k=u.job??u.order??'idle',tool=u.farmTool??'none';L.did[k]=(L.did[k]??0)+dt;L.tools[tool]=Math.round((L.tools[tool]??0)+dt);for(const w of Object.values(u.workTools??{}))if(w?.left>0)L.tools[w.id]=Math.round((L.tools[w.id]??0)+dt);add(work,u.team,k,dt);}
 for(const t of s.tribes)if(t&&t.id!==3&&t.alive){const now=goodsOf(t),old=stock.get(t.id);if(old)for(const k of new Set([...Object.keys(now),...Object.keys(old)])){const d=(now[k]??0)-(old[k]??0);if(d>1e-6)add(flow,t.id,'+'+k,d);else if(d<-1e-6)add(flow,t.id,'-'+k,-d);}stock.set(t.id,now);}
 wars2(s,before,now);
 for(const q of s.tradeNeeds?.offers??[])if(offers.get(q.id)!==q.phase){offers.set(q.id,q.phase);if(['proposed','loading','declined','failed','complete'].includes(q.phase))put({e:'offer',y:at(),id:q.id,t:q.from,who:nm(q.from),to:nm(q.to),give:[q.give.dish??q.give.kind,q.quoted?.giveAmount??q.give.amount],get:[q.get.dish??q.get.kind,q.quoted?.getAmount??q.get.amount],far:Math.round(Math.hypot(q.hall.x-g.campOf(q.from).x,q.hall.z-g.campOf(q.from).z)),hands:q.carriers.length||undefined,boat:q.water?1:undefined,phase:q.phase,why:q.reason||undefined});}
 for(const [id,u] of before)if(!now.has(id)&&u.team!==3&&u.type!=='leader'){let c='gone';if(u.hp<=0)try{c=deathCauseOf(u);}catch{}const d=of(u.team).died;d[c]=(d[c]??0)+1;obit(s,u,c);}
 for(const b of s.buildings)if(b.type==='townhall'&&b.hp>0&&b.team!==3){const was=halls.get(b.id);if(was===undefined){halls.set(b.id,b.team);const n=s.buildings.filter(x=>x.type==='townhall'&&x.hp>0&&x.team===b.team).length;if(n>1)put({e:'founded',y:at(),t:b.team,who:nm(b.team),why:s.strategy?.teams?.[b.team]?.place?.why});}else if(was!==b.team){halls.set(b.id,b.team);put({e:'captured',y:at(),t:b.team,who:nm(b.team),from:nm(was)});}}
 for(const [id,t] of halls)if(!s.buildings.some(b=>b.id===id&&b.hp>0)){halls.delete(id);put({e:'hall lost',y:at(),t,who:nm(t)});}
 for(const q of s.tradeNeeds?.offers??[])if(!done.has(q.id)&&['returned','completed','complete','done','settled'].includes(q.phase)){done.add(q.id);of(q.from).trades++;put({e:'trade',y:at(),t:q.from,who:nm(q.from),to:nm(q.to),give:q.give?.kind,get:q.get?.kind});}
 for(const [k,x] of Object.entries(s.strategy?.teams??{})){const seen=deeds.get(k)??-1;for(const d of x.deeds)if(d.t>seen){if(/could not/.test(d.text))of(+k).failed++;if(/managed to/.test(d.text))of(+k).ok++;put({e:'decided',y:+(d.t/Y).toFixed(2),t:+k,who:nm(+k),text:d.text});}if(x.deeds.length)deeds.set(k,x.deeds.at(-1).t);}
 for(const t of s.tribes){if(!t||t.id===3)continue;if(t.alive){if(!alive.has(t.id)&&s.time>30)put({e:'new people',y:at(),t:t.id,who:t.name,people:s.units.filter(u=>u.team===t.id&&u.hp>0).length,from:s.civs?.records?.find(r=>r.team===t.id)?.origin});alive.add(t.id);}else if(alive.delete(t.id))put({e:'ended',y:at(),t:t.id,who:nm(t.id),died:of(t.id).died});}
 for(const t of s.tribes)if(t&&t.alive&&t.id!==3){const r=rulerOf(g,t.id)?.ruler;if(r&&rulers.get(t.id)!==r.id){rulers.set(t.id,r.id);put({e:'ruler',y:at(),t:t.id,who:nm(t.id),name:r.name,traits:r.traits,ambitions:r.ambitions,comp:r.comp});}
  for(const o of s.tribes)if(o&&o.id>t.id&&o.id!==3&&o.alive){const k=t.id+'-'+o.id,war=!!(societyRelation(g,t.id,o.id).hostile||societyRelation(g,o.id,t.id).hostile);if(war!==wars.has(k)){war?wars.add(k):wars.delete(k);put({e:war?'war':'peace',y:at(),t:t.id,who:nm(t.id),other:nm(o.id),steps:[t.id,o.id].map(i=>s.strategy?.teams?.[i]?.steps?.[s.strategy.teams[i].at]).map(q=>q&&{v:q.v,to:q.to})});}}}
 if(s.time>=next){next+=Y;for(const t of s.tribes){if(!t||t.id===3||!t.alive)continue;const T=t.id,c=of(T),m=s.strategy?.teams?.[T],us=s.units.filter(u=>u.team===T&&u.hp>0),bs=s.buildings.filter(b=>b.team===T&&b.hp>0),kinds={};for(const b of bs)kinds[b.type]=(kinds[b.type]??0)+1;
   put({e:'year',y:Math.round(s.time/Y),t:T,who:t.name,pop:g.popNow(T),beds:g.popCap(T),halls:kinds.townhall??0,farms:kinds.farm??0,built:bs.length,flow:trim(flow.get(T)??{}),wit:trim(witOf(g,T)),fort:fortOf(T),ahead:lookOf(T),ties:tiesOf(T),hands:trim(Object.fromEntries(Object.entries(work.get(T)??{}).map(([k,n])=>[k,n/Y]))),kinds,food:Math.round(reserveSeconds(g,T)),age:t.age,unrest:Math.round(unrestOf(g,T)?.value??-1),metalHands:us.filter(u=>u.farmTool==='copperTools'||u.farmTool==='ironTools').length,goods:trim({wood:t.wood||0,stone:t.stone||0,copper:t.copper||0,iron:t.iron||0,food:t.food||0,...Object.fromEntries(Object.entries(t.items??{}).filter(([,n])=>typeof n==='number'&&n))}),came:c.came,died:c.died,trades:c.trades,ok:c.ok,failed:c.failed,aim:m?.star,near:m?.near,doing:m?.steps?.[m.at]?.v,beside:m?.side?.v,herd:herdNow(T),x:Math.round((performance.now()-t0)/1000)});C.set(T,{came:0,died:{},trades:0,ok:0,failed:0});flow.delete(T);work.delete(T);}
  flush();}
}}catch(err){ended='error';put({e:'error',y:at(),text:String(err?.stack??err).slice(0,900)});}
for(const u of g.state.units)if(u.team!==3&&u.hp>0)obit(g.state,u,'still living');
try{opened();}catch(err){put({e:'save refused',y:at(),text:String(err).slice(0,300)});}
put({e:'end',y:at(),why:ended,wallSeconds:Math.round((performance.now()-t0)/1000),halls:g.state.buildings.filter(b=>b.type==='townhall'&&b.hp>0&&b.pastTeams).map(b=>[...b.pastTeams,b.team])});flush();
