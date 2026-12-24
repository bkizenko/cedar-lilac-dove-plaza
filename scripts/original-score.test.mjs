import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {OriginalScore,SCORE_RULES as R} from '../src/game/music.ts';
import {SCORE,scenesFor,choosePiece,pieceFile} from '../src/game/scoreLibrary.ts';
const root=new URL('../',import.meta.url).pathname;
function rng(seed){return()=>{seed=seed*16807%2147483647;return seed/2147483647;};}
function fixture(seed=7){
 const oldA=globalThis.Audio,oldD=globalThis.document,decks=[];
 globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}};
 globalThis.Audio=class{paused=true;volume=0;l={};constructor(src){this.src=src;decks.push(this);}addEventListener(k,f){this.l[k]=f;}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}removeAttribute(){this.src='';}load(){}};
 const s=new OriginalScore(rng(seed)),w={mood:'peace',age:0,season:'Spring',night:false,people:10};
 return{s,w,decks,go(sec,over={}){Object.assign(w,over);for(let t=0;t<sec;t+=.5)s.update(w,.5);},open:()=>decks.filter(d=>d.src),end(){const d=decks.at(-1);d.pause();d.l.ended();},restore(){globalThis.Audio=oldA;globalThis.document=oldD;}};
}
const scenes=f=>f.s.piece.scenes;
test('every piece has a shipped file and every scene has a piece',()=>{
 for(const p of SCORE)assert.ok(fs.statSync(root+'public'+pieceFile(p)).size>500000,p.id);
 assert.deepEqual(fs.readdirSync(root+'public/audio/score').sort(),SCORE.map(p=>p.id+'.mp3').sort());
 for(const mood of['peace','raid','pillage'])for(let age=0;age<=8;age++)for(const season of['Spring','Summer','Autumn','Winter'])for(const night of[false,true])for(const calm of[false,true])for(let i=0;i<8;i++)assert.ok(choosePiece({mood,age,season,night},[],calm,rng(i*31+5)));
});
test('defending and attacking have their own music, shared only by Smoke on the Ridge',()=>{
 const ids=s=>SCORE.filter(p=>p.scenes.includes(s)).map(p=>p.id);
 assert.deepEqual(ids('raid'),['smoke-on-the-ridge','stand-at-the-gate','drums-at-the-ford']);assert.deepEqual(ids('pillage'),['march-out','smoke-on-the-ridge']);
 assert.deepEqual(scenesFor({mood:'raid',age:3,season:'Autumn',night:true},.1),['raid']);
});
test('three different pieces for being attacked and three for the night, and what was taken out is kept but never played',()=>{
 const ids=s=>SCORE.filter(p=>p.scenes.includes(s)).map(p=>p.id);assert.ok(ids('night').length>=3);assert.ok(!ids('night').some(i=>SCORE.find(p=>p.id===i).lively));
 for(const id of['hold-the-wall','night-watch']){assert.ok(fs.existsSync(root+`docs/archive/score/${id}.opus`));assert.ok(!SCORE.some(p=>p.id===id));}
 const licences=fs.readFileSync(root+'THIRD_PARTY_ASSETS.md','utf8');for(const lib of['VCSL','VSCO-2-CE','karoryfer-bigcat.cello','Karoryfer.HorsePulse','dsmolken.double-bass','gogodze-phu-vol-i','body_percussion'])assert.ok(licences.includes(lib),lib);
});
test('autumn brings the harvest festival; eerie pieces only on dark-season nights',()=>{
 const seen=(c,n=60)=>new Set(Array.from({length:n},(_,i)=>choosePiece({mood:'peace',age:1,night:false,...c},[],false,rng(i*97+3)).id));
 assert.ok(seen({season:'Autumn'}).has('harvest-festival'));assert.ok(!seen({season:'Summer'}).has('harvest-festival'));
 assert.ok(seen({season:'Winter',night:true}).has('old-bones'));for(const id of['old-bones','winter-omen']){assert.ok(!seen({season:'Winter'}).has(id));assert.ok(!seen({season:'Summer',night:true}).has(id));}
});
test('a battle cuts in at once, survives a lull, and ends in victory or mourning',()=>{
 for(const [people,scene] of [[10,'victory'],[7,'mourning']]){const f=fixture();try{
  f.s.unlock();f.go(10);assert.ok(scenes(f).includes('early'));
  f.go(.5,{mood:'raid'});assert.ok(scenes(f).includes('raid'));const war=f.s.piece;f.go(R.battleFade+1);assert.equal(f.open().length,1,'the calm piece has faded and closed');
  f.go(20);f.go(R.battleHold-2,{mood:'peace',people});assert.equal(f.s.piece,war,'a short lull keeps the war music');
  f.go(4);assert.ok(scenes(f).includes(scene));f.go(R.peaceFade+1);assert.equal(f.open().length,1);
 }finally{f.restore();}}
});
test('a brief skirmish returns to ordinary music',()=>{const f=fixture();try{f.s.unlock();f.go(5);f.go(3,{mood:'pillage'});f.go(R.battleHold+1,{mood:'peace'});assert.ok(!scenes(f).some(s=>['victory','mourning','raid','pillage'].includes(s)));}finally{f.restore();}});
test('season and night never cut a piece; a new age is scored after the rest; clicks keep the rest',()=>{
 const f=fixture();try{f.s.unlock();f.go(5);const p=f.s.piece;f.go(30,{season:'Winter',night:true,age:1});assert.equal(f.s.piece,p);assert.equal(f.decks.length,1);
 f.end();f.go(R.restMin-2);f.s.unlock();assert.equal(f.decks.length,1);assert.match(f.s.status,/Quiet/);f.go(R.restSpan+4);assert.ok(scenes(f).includes('ageUp'));}finally{f.restore();}
});
test('no quick repeats in a long peace, and memory holds one file at a time',()=>{
 const f=fixture(11);try{f.s.unlock();const played=[];for(let i=0;i<25;i++){f.go(4,{age:1});played.push(f.s.piece.id);assert.equal(f.open().length,1);f.end();f.go(R.restMin+R.restSpan+1);}
 for(let i=0;i<played.length;i++)assert.ok(!played.slice(Math.max(0,i-3),i).includes(played[i]),played.join(' '));assert.ok(new Set(played).size>=7);}finally{f.restore();}
});
test('mute, pause and dispose silence everything; unmuting resumes; calm removes lively peace music',()=>{
 const f=fixture();try{f.s.unlock();f.go(5);assert.ok(f.decks[0].volume>0);f.s.setMuted(true);assert.ok(f.decks.every(d=>d.paused&&d.volume===0));f.go(5);f.s.setMuted(false);assert.equal(f.decks.at(-1).paused,false);
 f.s.setUserPaused(true);assert.ok(f.decks.every(d=>d.paused));f.s.setUserPaused(false);f.s.calm=true;for(let i=0;i<12;i++){f.s.skip();assert.ok(!f.s.piece.lively);}
 f.s.dispose();assert.ok(f.decks.every(d=>!d.src));}finally{f.restore();}
});
test('a browser-blocked or interrupted score retries without requiring a new game',async()=>{
 const f=fixture();try{f.s.unlock();await Promise.resolve();await Promise.resolve();await Promise.resolve();const d=f.decks[0];d.pause();f.go(6);assert.equal(d.paused,false);}finally{f.restore();}
});
