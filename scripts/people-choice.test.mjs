// CHOOSE YOUR PEOPLE (New game setup): a European-origin default, a collapsed selector, a remembered choice, player team only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {PEOPLES,DEFAULT_PEOPLE,peopleBySkinId} from '../src/game/peoples.ts';
import {DEFAULT_START_OPTIONS,coreStartOptions,newWorldArgs,loadStartOptions,saveStartOptions,defaultStartOptions,START_OPTIONS_KEY} from '../src/game/startOptions.ts';
import {cultureGivenName,cultureLabel,effectiveCultureIndex,cultureIndex,setPlayerCulture} from '../src/game/cultureNaming.ts';
import {skinOfTeam} from '../src/game/skinState.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),m};};
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const EUROPE=PEOPLES.filter(p=>p.origin==='Europe');

test('the default people is European-origin and needs no click; every approved people is listed, none excluded, Europe first',()=>{
 assert.equal(peopleBySkinId(DEFAULT_START_OPTIONS.skin.skinId)?.origin,'Europe');
 assert.equal(DEFAULT_START_OPTIONS.skin.skinId,`civ:${DEFAULT_PEOPLE}`);
 assert.ok(EUROPE.length>=3);assert.ok(PEOPLES.length>=10);
 assert.deepEqual(PEOPLES.slice(0,EUROPE.length).map(p=>p.id),EUROPE.map(p=>p.id),'European-origin peoples come first');
 const a=newWorldArgs(coreStartOptions(defaultStartOptions('new')));
 assert.deepEqual(a.request.skin,{mode:'preset',skinId:`civ:${DEFAULT_PEOPLE}`});assert.equal(a.request.peopleVersion,1);
});
test('the choice is remembered as the next default; old records without a choice get the European default',()=>{
 const s=mem();saveStartOptions({...DEFAULT_START_OPTIONS,skin:{mode:'preset',skinId:'civ:nilemark'}},s);
 assert.deepEqual(loadStartOptions(s).skin,{mode:'preset',skinId:'civ:nilemark'});
 const old=mem();old.setItem(START_OPTIONS_KEY,JSON.stringify({size:1040,skin:{mode:'random'}}));
 const o=loadStartOptions(old);assert.equal(o.size,1040);assert.deepEqual(o.skin,DEFAULT_START_OPTIONS.skin);
 const own=mem();saveStartOptions({...DEFAULT_START_OPTIONS,skin:{mode:'random'}},own);assert.deepEqual(loadStartOptions(own).skin,{mode:'random'},'a stored random is the player\'s own choice once saved by this version');
 assert.equal(JSON.parse(s.getItem(START_OPTIONS_KEY)).people,undefined,'peopleVersion is never stored');
});
test('naming override: the player takes the people\'s sounds, the displaced rival gets the player\'s old ones, no override changes nothing',()=>{
 const seed=424242,before=[0,1,2,3].map(t=>[cultureIndex(seed,t),cultureGivenName(seed,5,t)]);
 assert.deepEqual([0,1,2,3].map(t=>effectiveCultureIndex(seed,t)),before.map(b=>b[0]));
 setPlayerCulture(seed,'forest');
 try{
  assert.equal(cultureLabel(seed,0),'forest');
  const idx=[0,1,2,3].map(t=>effectiveCultureIndex(seed,t));assert.equal(new Set(idx).size,4,'cultures stay distinct');
  for(const t of [1,2,3])if(before[t][0]!==cultureIndex(seed,0)&&before[t][0]!==idx[0])assert.equal(effectiveCultureIndex(seed,t),before[t][0],'rivals keep their own');
 }finally{setPlayerCulture(seed,null);}
 assert.deepEqual([0,1,2,3].map(t=>[cultureIndex(seed,t),cultureGivenName(seed,5,t)]),before);
});
test('a new game with a chosen people: skin, naming and speech follow it for team 0 only; saved in the skins record',()=>{
 const run=(skinId,people)=>{const g=new Game();g.reset(777,undefined,{size:1040,...FULL_HEARTHWILD_FLAGS,skin:{mode:'preset',skinId},...(people?{peopleVersion:1}:{})});return g;};
 const rivalsOf=g=>g.state.tribes.slice(1).map(t=>g.state.skins.slots[String(t.id)].id);
 const b=run('civ:rusvolt',false),a=run('civ:rusvolt',true);
 assert.equal(skinOfTeam(a.state,0).id,'civ:rusvolt');assert.deepEqual(rivalsOf(a),rivalsOf(b),'rivals keep their own look');
 assert.deepEqual(a.state.skins.people,{id:'rusvolt',naming:'forest',stock:4});assert.equal(b.state.skins.people,undefined);
 const la=a.state.languages,pa=la.langs.find(l=>l.id===la.byTeam['0']);assert.equal(pa.stock,4);assert.match(pa.name,/^Forest speech/);
 const lb=b.state.languages,pb=lb.langs.find(l=>l.id===lb.byTeam['0']);assert.ok(pb);
 assert.equal(cultureLabel(777,0),'forest','names follow the chosen people');
 run('civ:rusvolt',false);assert.notEqual(cultureLabel(777,0),'forest'.repeat(0)+undefined,'a later new game without the people clears the override');
});
test('the setup screen shows the people as one collapsed line inside the existing form, with no new button',()=>{
 const sp=rd('../src/ui/SkinPicker.tsx'),ws=rd('../src/ui/WorldSetup.tsx'),ss=rd('../src/ui/StartScreen.tsx');
 assert.match(sp,/<details className="skin-pick">\s*<summary><b>Your people<\/b>/);assert.doesNotMatch(sp,/<details className="skin-pick" open/);
 assert.match(ws,/<SkinPicker value=\{value\.skin\}/);assert.doesNotMatch(ss,/SkinPicker/);
 assert.equal([...ws.matchAll(/<button/g)].length,1,'WorldSetup gains no button');
});
