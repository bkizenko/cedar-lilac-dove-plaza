// Names, colours and flags of peoples and towns (docs/NAMES.md): the player, rivals, daughters, breakaways, newcomers; new and old saves.
import test from 'node:test';import assert from 'node:assert/strict';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {DEFAULT_START_OPTIONS,openingPeople,sanitizeStartOptions,saveStartOptions,newWorldArgs,coreStartOptions} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {tickCommunities} from '../src/game/communities.ts';
import {foundSocietyFromBreakaway} from '../src/game/societyBreakaway.ts';
import {landArrival} from '../src/game/civs/landing.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {PEOPLE_PHONOLOGY} from '../src/game/peopleNaming.ts';
import {civSpeech} from '../src/game/peoples.ts';
import {sampleFeats} from '../src/game/languages/fields.ts';
import {placeName,placeCandidates,rollName,worn} from '../src/game/naming/toponyms.ts';
import {word} from '../src/game/languages/lexicon.ts';
import {goodName,isRude,isRealPlace,sayable,tooAlike} from '../src/game/naming/screen.ts';
import {nameTown,soundsOf,flagOf,takenNames} from '../src/game/naming/society.ts';
import {believable,calmSkin,mapColour,isGarish,MAP_COLOURS,SWATCHES} from '../src/game/naming/colours.ts';
import {playerPeopleName,playerSkin} from '../src/game/naming/player.ts';
import {buildSkins,ownSkin} from '../src/game/skinState.ts';
import {skinFromCiv} from '../src/scene/civSkin.ts';
import {generateCiv} from '../src/game/civGenerator.ts';
import {identityIssue,societyIdentity} from '../src/game/societyIdentity.ts';
import {earnSkin} from '../src/scene/eraPalette.ts';
import {BASELINE,hexHsl} from '../src/game/palette/rules.ts';
import {deltaE} from '../src/scene/tasteEnvelope.ts';
import {SkinPicker,PeopleChoice} from '../src/ui/SkinPicker.tsx';
import {TownName} from '../src/ui/hearth/TownName.tsx';

const V=21;
const start=(seed,skin={mode:'random',roll:seed+5})=>{const g=new Game();g.reset(seed,V,newWorldArgs(coreStartOptions({...DEFAULT_START_OPTIONS,skin})).request);g.enterIsland();return g;};
const own={mode:'own',base:'steppan',name:'Áran Folk',primary:'#ff00ff',secondary:'#d8ccb0',emblem:'oakLeaf'};
const hallAt=(g,team,x,z)=>{const h=g.makeBld('townhall',x,z,team);g.state.buildings.push(h);return h;};
const settle=(g,hall,n=6)=>{for(let i=0;i<n;i++){const u=g.spawnUnit('worker',hall.x+i,hall.z+3,hall.team);u.homeHall=hall.id;u.order='hold';}};
const tick=g=>{g.state.communityTimer=0;tickCommunities(g,1);};
const tongue=(id,seed=5)=>({sounds:id,lang:{stock:civSpeech(id).stock,feats:sampleFeats(seed,0,30,20)}});
const PLACES=[[['river','forest'],['ford','village']],[['sea','fish'],['shore','home']],[['hill','stone'],['hill','village']],[['salt'],['village']],[['forest','herd'],['forest','home']],[['copper','mountain'],['stone']]];

test('every people makes many short, sayable, clean and different town names, the same each time',()=>{
 for(const id of Object.keys(PEOPLE_PHONOLOGY))for(let seed=1;seed<=12;seed++){
  const t=tongue(id,seed),used=[];
  for(let i=0;i<24;i++){
   const [marks,kinds]=PLACES[i%PLACES.length],p={marks,kinds,founder:rollName(id,seed*50+i),mother:used[0]};
   const n=placeName(t,p,seed,i*97,i*31,used);
   assert.deepEqual(placeName(t,p,seed,i*97,i*31,used),n,'pure');
   assert.ok(goodName(n.name),id+' '+n.name);assert.ok(n.name.replace(' ','').length<=13,n.name);assert.ok(!used.some(u=>tooAlike(u,n.name)),n.name);used.push(n.name);
  }
 }
});
test('a name carries the people\'s own word for the place, and kin peoples share it',()=>{
 for(const id of ['skoldar','tigrane','vedara']){
  const t=tongue(id),c=placeCandidates(t,{marks:['salt'],kinds:['village']},3,10,10).find(c=>c.why==='salt town');
  assert.ok(c.name.toLowerCase().startsWith(worn(word(t.lang,'salt')).slice(0,2)),`${c.name} from ${word(t.lang,'salt')}`);
 }
 const root=id=>placeCandidates(tongue(id),{marks:['salt'],kinds:['village']},3,10,10).find(c=>c.why==='salt town').name.slice(0,3);
 assert.equal(root('skoldar'),root('quillan'),'cousins, one stock');assert.notEqual(root('skoldar'),root('steppan'),'strangers');
});
test('the screen throws out rude, joke and real names and piles of letters',()=>{
 for(const n of ['Shitar','Nazgul','Analor','Dakar','New Paris','Lagos','Goat','Hell'])assert.equal(goodName(n),false,n);
 for(const n of ['Krrth','Aeiou','Mnptar','Xqzra','Bababa'])assert.equal(sayable(n),false,n);
 for(const n of ['Vebith','Ud Hurume','Simond'])assert.equal(goodName(n),true,n);
 assert.ok(isRude('Fuckar'));assert.ok(isRealPlace('Dakar'));
});
test('over many seeds the peoples of a world never share a name, and no made name is rude or real',()=>{
 for(let seed=1;seed<=400;seed++){const seen=[];for(const id of Object.keys(PEOPLE_PHONOLOGY)){const n=rollName(id,seed,seen);assert.ok(goodName(n,9),n);seen.push(n);}assert.equal(new Set(seen).size,seen.length);}
});
test('new game: the player and every rival have their own name, flag and quiet map colour',()=>{
 for(const seed of [11,777]){
  const g=start(seed),s=g.state,peoples=s.tribes.filter(t=>t.id!==3);
  assert.equal(new Set(peoples.map(t=>t.name)).size,peoples.length);
  for(const t of peoples){assert.ok(goodName(t.name),t.name);assert.equal(identityIssue(t.identity),null);assert.deepEqual(t.identity,flagOf(s.skins.slots[String(t.id)]));
   if(t.id)assert.ok(MAP_COLOURS.includes(t.color),t.color);
   const L=s.languages;assert.match(L.langs.find(l=>l.id===L.byTeam[String(t.id)]).name,new RegExp('speech of the '+t.name+'$'));}
  assert.equal(new Set(peoples.filter(t=>t.id).map(t=>t.color)).size,peoples.length-1);
  assert.equal(s.tribes[0].name,playerPeopleName({mode:'random',roll:seed+5}),'the name shown on the start screen');
  assert.equal(s.skins.slots['0'].id,playerSkin({mode:'random',roll:seed+5}).id,'and the look');
 }
});
test('towns of the player and a rival, a second town and a reload: named once, kept for good',()=>{
 const g=start(777),s=g.state;
 for(const team of [0,1]){const c=g.campOf(team);for(const [dx,dz] of [[0,0],[140,20],[-150,60]])settle(g,hallAt(g,team,c.x+dx,c.z+dz),4);}
 tick(g);const recs=s.communities;assert.ok(recs.length>=6);
 for(const r of recs){assert.ok(goodName(r.name),r.name);assert.doesNotMatch(r.name,/hearth/);assert.ok(r.why===undefined||r.why.length<=80);}
 assert.equal(new Set(recs.map(r=>r.name)).size,recs.length);
 const before=JSON.stringify(recs.map(r=>[r.hall,r.name,r.why]));tick(g);assert.equal(JSON.stringify(recs.map(r=>[r.hall,r.name,r.why])),before);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(raw);const back=decodeGame(raw);tick(back);
 assert.equal(JSON.stringify(back.state.communities.map(r=>[r.hall,r.name,r.why])),before);
 assert.deepEqual(back.state.tribes.map(t=>[t.name,t.color,t.identity]),s.tribes.map(t=>[t.name,t.color,t.identity]));
 // the same world gives the same names
 const h=s.buildings.find(b=>b.id===recs[0].hall),alone={...s};assert.ok(alone);const a=nameTown(g,h),b=nameTown(g,h);assert.deepEqual(a,b);
});
test('naming draws nothing from the simulation\'s random numbers',()=>{
 const g=start(11),real=Math.random;let n=0;Math.random=()=>{n++;return real();};
 try{const c=g.campOf(0);nameTown(g,{id:9e6,team:0,x:c.x,z:c.z});rollName('skoldar',4);playerPeopleName({mode:'random',roll:9});}finally{Math.random=real;}
 assert.equal(n,0);
});
test('a breakaway keeps the name of its town and its mother people\'s sounds; a taken town keeps its name',()=>{
 const g=start(5),s=g.state,c=g.campOf(1);
 const home=s.buildings.find(b=>b.team===1&&b.type==='townhall')??hallAt(g,1,c.x,c.z),hall=hallAt(g,1,home.x+160,home.z);settle(g,home,8);settle(g,hall,6);tick(g);
 const name=s.communities.find(r=>r.hall===hall.id).name,id=foundSocietyFromBreakaway(g,hall.id);
 assert.ok(id>=4);assert.equal(s.tribes[id].name,name);assert.equal(s.communities.find(r=>r.hall===hall.id).name,name);
 assert.equal(soundsOf(s,id),soundsOf(s,1),'kin');assert.equal(identityIssue(s.tribes[id].identity),null);assert.ok(MAP_COLOURS.includes(s.tribes[id].color));
 const r=s.communities.find(r=>r.team===1);r.team=0;const old=r.name;tick(g);assert.equal(r.name,old);
});
test('newcomers from beyond the map are named, flagged and coloured the same way',()=>{
 const g=start(21);let r=null;for(let id=1;id<6&&!r;id++)r=landArrival(g,{id,kind:'landSeekers',side:'n',at:0,due:0,heard:true});
 assert.ok(r,'they landed');const t=g.state.tribes[r.team];assert.ok(goodName(t.name),t.name);assert.equal(takenNames(g.state).filter(n=>n===t.name).length,1);
 assert.equal(identityIssue(t.identity),null);assert.ok(MAP_COLOURS.includes(t.color));
 for(const h of [g.state.skins.slots[String(r.team)].palette.cloth.hex,g.state.skins.slots[String(r.team)].palette.accent.hex])assert.equal(isGarish(h),false,h);
 tick(g);const rec=g.state.communities.find(c=>c.team===r.team);assert.ok(goodName(rec.name),rec.name);
});
test('old saves keep their names, colours and flags',()=>{
 const g=new Game();g.reset(42,undefined,{size:1040});g.enterIsland();const s=g.state,c=g.campOf(0),hall=s.buildings.find(b=>b.type==='townhall'&&b.team===0)??hallAt(g,0,c.x,c.z);
 assert.equal(s.tribes[0].name,'Dawnfolk');s.communities=[{hall:hall.id,team:0,name:'Dawnfolk hearth',founded:0,emptySince:null,status:'growing'}];
 const names=s.tribes.map(t=>[t.name,t.color]),flags=s.tribes.map(t=>societyIdentity(g,t.id)),raw=encodeGame(g);validateGameSave(raw);const back=decodeGame(raw);tick(back);
 assert.equal(back.state.communities.find(r=>r.hall===hall.id).name,'Dawnfolk hearth');assert.deepEqual(back.state.tribes.map(t=>[t.name,t.color]),names);
 assert.deepEqual(back.state.tribes.map(t=>societyIdentity(back,t.id)),flags);assert.ok(back.state.tribes.every(t=>t.identity===undefined));
});
test('rename a town and the people: checked, saved, and only your own',()=>{
 const g=start(777),s=g.state,c=g.campOf(0),a=hallAt(g,0,c.x,c.z),b=hallAt(g,0,c.x+140,c.z),r=g.campOf(1),foe=hallAt(g,1,r.x,r.z);for(const h of [a,b,foe])settle(g,h,4);tick(g);
 const run=cmd=>{assert.equal(isEngineDispatchCommand(cmd),true);return applyEngineCommand(g,cmd,{selectedUnitIds:[]});};
 assert.equal(run({kind:'rename-town',hall:a.id,name:'  Søren’s   Ford '}).accepted,true);assert.equal(s.communities.find(x=>x.hall===a.id).name,'Søren’s Ford');
 assert.equal(run({kind:'rename-town',hall:b.id,name:'søren’s ford'}).accepted,false);
 assert.equal(run({kind:'rename-town',hall:foe.id,name:'Mine'}).accepted,false);
 for(const name of ['','x','a'.repeat(25),'<b>hi</b>','Bad\u202ename','12'])assert.equal(applyEngineCommand(g,{kind:'rename-town',hall:b.id,name},{selectedUnitIds:[]}).accepted,false,JSON.stringify(name));
 assert.equal(run({kind:'rename-people',name:'Áran Folk'}).accepted,true);assert.equal(run({kind:'rename-people',name:s.tribes[1].name}).accepted,false);
 const raw=encodeGame(g);validateGameSave(raw);const back=decodeGame(raw);tick(back);
 assert.equal(back.tribe(0).name,'Áran Folk');assert.equal(back.state.communities.find(x=>x.hall===a.id).name,'Søren’s Ford');assert.match(back.state.languages.langs.find(l=>l.id===back.state.languages.byTeam['0']).name,/Áran Folk$/);
});
test('a made people: name, colours and emblem reach the world; flags at once, cloth when the dye is earned',()=>{
 const o=sanitizeStartOptions({...DEFAULT_START_OPTIONS,skin:own});assert.deepEqual(o.skin,own);
 for(const bad of [{base:'nowhere'},{name:''},{primary:'red'},{emblem:'skull'}])assert.deepEqual(sanitizeStartOptions({skin:{...own,...bad}}).skin,DEFAULT_START_OPTIONS.skin);
 const g=start(9,o.skin),s=g.state,skin=s.skins.slots['0'];
 assert.equal(s.tribes[0].name,'Áran Folk');assert.equal(s.tribes[0].identity.primary,'#ff00ff');assert.equal(s.tribes[0].identity.crest,'oakLeaf');assert.equal(s.tribes[0].color,'#ff00ff');
 assert.equal(skin.grammar,'steppan');assert.equal(s.skins.people.id,'steppan');
 const worn=earnSkin(skin,BASELINE);assert.equal(isGarish(worn.palette.cloth.hex),false);assert.notEqual(worn.garb.body,'#ff00ff');
 const raw=encodeGame(g);validateGameSave(raw);const back=decodeGame(raw);assert.deepEqual(back.state.tribes[0],s.tribes[0]);assert.deepEqual(back.state.skins,s.skins);
});
test('the game never deals a loud colour: 1,200 made peoples, then whole casts',()=>{
 for(let seed=1;seed<=400;seed++)for(const mode of ['free','remix','generated']){
  const k=calmSkin(skinFromCiv(generateCiv(seed,seed%5,mode)));
  for(const hex of [...Object.values(k.palette).map(p=>p.hex),k.garb.body,k.garb.trim]){assert.equal(isGarish(hex),false,`${seed} ${mode} ${hex}`);const [h,sat,l]=hexHsl(hex);if(l>.2&&l<.8){if(h>=66&&h<170)assert.ok(sat<=.33,'lime '+hex);if(h>=262&&h<345)assert.ok(sat<=.29,'purple '+hex);}}
 }
 for(let seed=1;seed<=60;seed++)for(const s of Object.values(buildSkins(seed,6,{mode:'random',roll:seed},true).slots))if(s.palette&&s.mode!=='preset')assert.equal(isGarish(s.palette.cloth.hex)||isGarish(s.palette.accent.hex),false);
 for(const c of [...MAP_COLOURS,...SWATCHES.map(s=>s.hex)])assert.equal(isGarish(c),false,c);
 assert.equal(believable('#a4503a'),'#a4503a');assert.ok(isGarish('#8c58a3')&&isGarish('#7fd62a'));
});
test('two hundred peoples in one world: every name, colour and town name is its own',()=>{
 const ids=Object.keys(PEOPLE_PHONOLOGY),names=[],colours=[],towns=[];
 for(let i=0;i<200;i++){const id=ids[i*5%ids.length],n=rollName(id,i*31+7,names);assert.ok(goodName(n)&&!names.some(o=>tooAlike(o,n)),n);names.push(n);
  const c=mapColour(calmSkin(skinFromCiv(generateCiv(i,i%4,'free'))).palette.cloth.hex,colours);assert.equal(isGarish(c),false,c);assert.ok(colours.every(o=>deltaE(o,c)>=.02),`${i} ${c} too close`);colours.push(c);
  const t=placeName(tongue(id,3),{marks:['river','forest'],kinds:['ford','village']},3,i*40,i*17,[...names,...towns]).name;assert.ok(goodName(t),t);towns.push(t);}
 assert.equal(new Set([...names,...towns]).size,400);assert.equal(new Set(colours).size,200);
});
test('a new game opens on Random until a people is picked, and remembers the pick',()=>{
 const m=new Map(),st={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 assert.deepEqual(openingPeople(()=>7,st),{mode:'random',roll:7});
 saveStartOptions({...DEFAULT_START_OPTIONS,skin:own},st);assert.deepEqual(openingPeople(()=>7,st),own);
 saveStartOptions({...DEFAULT_START_OPTIONS,skin:{mode:'random',roll:3}},st);assert.deepEqual(openingPeople(()=>8,st),{mode:'random',roll:8});
});
test('the screens show it: three choices, a flag, a dice; the town card offers a rename',()=>{
 const html=v=>renderToStaticMarkup(React.createElement(SkinPicker,{value:v,onChange(){}}));
 for(const v of [{mode:'random',roll:5},{mode:'preset',skinId:'civ:skoldar'},own]){const h=html(v);for(const w of ['Random','Preset','Make your own','Your flag'])assert.match(h,new RegExp(w));assert.ok(h.includes(playerPeopleName(v)));}
 assert.match(renderToStaticMarkup(React.createElement(PeopleChoice,{value:own,onChange(){}})),/^<div/,'stands alone');
 assert.match(html(own),/aria-label="Name of your people"/);assert.match(html(own),/Main colour/);assert.match(html(own),/any colour/);
 const g=start(777),c=g.campOf(0),a=hallAt(g,0,c.x,c.z);settle(g,a);tick(g);const n=g.state.communities.find(x=>x.hall===a.id).name;
 const card=renderToStaticMarkup(React.createElement(TownName,{engine:{game:g},hall:a.id,name:n}));assert.ok(card.includes(n));assert.match(card,/Rename town/);assert.match(card,/Rename your people/);
});
test('own skin and flag stay readable whatever two colours are picked',()=>{
 for(const a of ['#000000','#ffffff','#808080','#ffff00','#0000ff'])for(const b of ['#000000','#ffffff','#808080'])assert.equal(identityIssue(flagOf(ownSkin({...own,primary:a,secondary:b}))),null,a+b);
});
