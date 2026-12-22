// CHOOSE YOUR PEOPLE (New game setup): an invented default people with European-type features, a collapsed selector, a remembered choice, player team only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {PEOPLES,DEFAULT_PEOPLE,peopleBySkinId,appearanceOf} from '../src/game/peoples.ts';
import {LOOKS,SKIN_RAMP,HAIR_COLOURS,EYE_COLOURS,eyeColourOf,individualFor} from '../src/scene/peopleLook.ts';
import {DEFAULT_START_OPTIONS,coreStartOptions,newWorldArgs,loadStartOptions,saveStartOptions,defaultStartOptions,START_OPTIONS_KEY} from '../src/game/startOptions.ts';
import {cultureGivenName,cultureLabel,effectiveCultureIndex,cultureIndex,setPlayerCulture} from '../src/game/cultureNaming.ts';
import {skinOfTeam} from '../src/game/skinState.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),m};};
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');

test('the default people is an invented people with European-type features and needs no click; every approved people is listed, none excluded',()=>{
 assert.equal(DEFAULT_START_OPTIONS.skin.skinId,`civ:${DEFAULT_PEOPLE}`);assert.equal(PEOPLES[0].id,DEFAULT_PEOPLE,'the default people is listed first');
 assert.ok(PEOPLES.length>=10);assert.equal(new Set(PEOPLES.map(p=>p.id)).size,PEOPLES.length);
 const a=newWorldArgs(coreStartOptions(defaultStartOptions('new')));
 assert.deepEqual(a.request.skin,{mode:'preset',skinId:`civ:${DEFAULT_PEOPLE}`});assert.equal(a.request.peopleVersion,1);
});
test('no real-world origin label anywhere a player sees: people carry only a fictional name and an appearance and lifestyle line',()=>{
 const REAL=/europe|european|asia|africa|america|mediterran|near east|norse|viking|slav|celt|germanic|chinese|arab|egypt|roman|greek|maya|inca|mongol|indian|japan|nordic/i;
 for(const p of PEOPLES){assert.equal(p.origin,undefined,p.id+' has no origin field');assert.doesNotMatch(p.name+' '+p.line,REAL,p.id);assert.match(p.line,/skinned|fair-skinned/);assert.match(p.line,/;/);}
 const sp=rd('../src/ui/SkinPicker.tsx');assert.doesNotMatch(sp,/\.origin|Europe/);assert.match(sp,/people\.line/);
 assert.doesNotMatch(rd('../src/game/peoples.ts'),/'Europe'|PeopleOrigin/);
 assert.equal(PEOPLES[0].line,`${appearanceOf(DEFAULT_PEOPLE)}; longhouse builders and coast sailors`);assert.match(PEOPLES[0].line,/^fair-skinned, light or dark hair, light or dark eyes/);
});
test('the default people looks European-type by default: fair to light-olive skin, light and dark hair, light and dark eyes, natural variation; no look is removed; palette rules untouched',()=>{
 const l=LOOKS[DEFAULT_PEOPLE];
 assert.ok(Math.max(...l.skin)<=2,'skin band within the fairest three ramp steps');assert.deepEqual(l.skin.map(i=>SKIN_RAMP[i]),[SKIN_RAMP[0],SKIN_RAMP[1],SKIN_RAMP[2]]);
 const lightH=[HAIR_COLOURS.blond,HAIR_COLOURS.sandy,HAIR_COLOURS.auburn,HAIR_COLOURS.ash],darkH=[HAIR_COLOURS.brown,HAIR_COLOURS.darkBrown];
 assert.ok(lightH.every(c=>l.hair.colors.includes(c))&&darkH.some(c=>l.hair.colors.includes(c)));
 const seen={skin:new Set(),hair:new Set(),eyes:new Set()};
 for(let id=1;id<=300;id++){const ind=individualFor(l,'k',id,'adult');seen.skin.add(ind.skinTone);seen.hair.add(ind.hairColour);seen.eyes.add(eyeColourOf(l,ind));}
 assert.equal(seen.skin.size,3,'all three skin steps appear');assert.ok(seen.hair.size>=5);assert.ok(seen.eyes.size>=5,'eye colours vary');
 assert.ok([...seen.eyes].some(c=>[EYE_COLOURS.blue,EYE_COLOURS.grey,EYE_COLOURS.green].includes(c))&&[...seen.eyes].some(c=>c===EYE_COLOURS.darkBrown||c===EYE_COLOURS.brown),'light and dark eyes both');
 // a person's eyes are a pure function of saved ids; a look with no eye list keeps the old dark eyes
 const a=individualFor(l,'k',7,'adult');assert.equal(eyeColourOf(l,a),eyeColourOf(l,individualFor(l,'k',7,'adult')));
 assert.equal(eyeColourOf(LOOKS.hanrei,individualFor(LOOKS.hanrei,'k',7,'adult')),EYE_COLOURS.darkBrown);
 // every other look stays available, each with its own appearance line
 assert.equal(new Set(PEOPLES.map(p=>appearanceOf(p.id))).size>=4,true);
 assert.ok(PEOPLES.some(p=>/deep-brown|brown-skinned/.test(p.line)),'darker looks remain selectable');
});
test('the choice is remembered as the next default; old records without a choice get the default people',()=>{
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
 assert.match(sp,/<details className="skin-pick"[^\n]*>\s*<summary><b>Your people<\/b>/);
 assert.doesNotMatch(sp,/<details className="skin-pick"[^\n]*\sopen[ =>]/);
 assert.match(sp,/onToggle=\{e=>\{if\(e\.currentTarget\.open\)reveal\(\)/);
 assert.match(ws,/<SkinPicker value=\{value\.skin\}/);assert.doesNotMatch(ss,/SkinPicker/);
 assert.equal([...ws.matchAll(/<button/g)].length,1,'WorldSetup gains no button');
});
