// LATE2 piece 5: Industrial music palette, ages list and readiness card polish.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calmTrack} from '../src/scene/audioState.ts';
import {peacefulMusic,TRACKS} from '../src/game/music.ts';

/** The palette as it was before LATE2 (ages 0 to 5 must not change in any world). */
function legacy(age,season,calm){const winter=season==='Winter',autumn=season==='Autumn';
 if(calm)return winter?'harp':autumn||age>=2&&season==='Summer'?'folk':'village';
 if(age<=0)return winter||autumn?'adventure':'village';if(age===1)return winter?'village':'adventure';if(age===2)return winter||autumn?'adventure':'folk';if(age===3)return winter?'village':autumn?'adventure':'folk';if(age===4)return winter?'adventure':'folk';return winter?'village':!autumn&&!calm?'celtic':'folk';}
test('music: ages 0 to 5 are exactly as before; the Industrial Age has its own palette; both files agree; calm mode stays calm',()=>{
 const seasons=['Spring','Summer','Autumn','Winter'];
 for(const age of [0,1,2,3,4,5])for(const s of seasons)for(const calm of [true,false]){assert.equal(calmTrack(age,s,calm),legacy(age,s,calm));assert.equal(peacefulMusic(age,s,calm),legacy(age,s,calm));}
 for(const s of seasons)for(const calm of [true,false]){assert.equal(calmTrack(6,s,calm),peacefulMusic(6,s,calm));assert.ok(TRACKS[peacefulMusic(6,s,calm)]);}
 assert.ok(seasons.some(s=>calmTrack(6,s,false)!==calmTrack(5,s,false)),'a distinct Industrial palette');
 for(const s of seasons)assert.equal(calmTrack(6,s,true),calmTrack(5,s,true),'calm mode is unchanged');
 assert.notEqual(calmTrack(6,'Spring',false),'celtic');assert.notEqual(calmTrack(6,'Spring',false),'battle');
});
test('ui: the readiness card shows the coke, pig iron and ironworks rows on the way into the Industrial Age; the ages list places earlier buildings',()=>{
 const read=p=>readFileSync(new URL('../src/ui/'+p,import.meta.url),'utf8');
 const a=read('AgeReadiness.tsx');assert.match(a,/Coke in store/);assert.match(a,/Pig iron in store/);assert.match(a,/Ironworks finished/);assert.match(a,/ladderE===1&&hud\.age===5/);
 const s=read('hearth/screens.tsx');assert.match(s,/disabled=\{age>hud\.age\|\|!!hud\.ended\}/);assert.match(s,/isLadderEBuilding/);
});
