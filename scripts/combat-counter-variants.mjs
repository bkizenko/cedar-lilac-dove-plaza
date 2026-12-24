// Extra sensitivity checks. Keep the equal baseline and the variant fights separate.
import {counterBattle,PAIRS} from './combat-counter-witness.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const output=process.argv.find(a=>a.startsWith('--out='))?.slice(6);
assert.ok(output,'provide --out=unique-path.json');
const rows=[];
for(const [favored,other] of PAIRS){
 for(const option of [{otherCount:8},{formations:false},{armorOther:true}]){
  const sample=[];
  for(let seed=1;seed<=4;seed++){
   const row=counterBattle({seed,favored,other,gap:seed<=2?20:24,...option});
   if(option.armorOther)assert.ok(row.prevented>0,'worn armor actually absorbed incoming damage');
   if(option.formations===false)assert.deepEqual(row.formationMembers,[0,0]);
   sample.push(row);
  }
  console.log(favored,other,option,sample.map(r=>r.winner));
  rows.push(...sample);
 }
}
writeFileSync(output,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
