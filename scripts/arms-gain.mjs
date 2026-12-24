/** What drill and skill are worth: equal companies, one side practised. args: fights each */
import {play} from './combat-redteam.mjs';
import {newRecord} from '../src/game/skills.ts';
const N=Number(process.argv[2]??8),only=process.argv[3]??'',s=(type,count,formation='line')=>({type,count,formation});
const give=(u,skill,xp)=>{u.skills=u.skills??newRecord(u.id);u.skills.x[skill]=[xp,0,xp,0,0];u.ageT=1800*25;};
const rows=[['nothing (spears)',s('spearman',20),()=>{}],['drilled',s('spearman',20),u=>{u.discipline=.9;}],['spear skill',s('spearman',20),u=>give(u,'spear',1000)],['drilled and skilled',s('spearman',20),u=>{u.discipline=.9;give(u,'spear',1000);}],['sword and shield skill',s('swordsman',20),u=>{give(u,'blade',1300);give(u,'shield',1000);}],['bow skill',s('archer',16),u=>give(u,'bow',1500)],['hunters with bows',s('archer',16),u=>give(u,'hunting',3000)]];
for(const [name,side,gift] of rows){if(!name.includes(only))continue;let w=0,l=0,downA=0,downB=0;
 for(let i=1;i<=N;i++){const east=i%2===0;let done=false;let last;const r=play(side,side,{seed:i*7,each:m=>{if(!done){done=true;for(const u of east?m.b:m.a)gift(u);}last=m;}});
  const won=/West/.test(r.result)?!east:/East/.test(r.result)?east:null;if(won===true)w++;else if(won===false)l++;const hurt=l=>l.filter(u=>u.hp<u.maxHp*.35).length;downA+=hurt(east?last.b:last.a);downB+=hurt(east?last.a:last.b);}
 console.log(name,'| practised win',w+'/'+N,'lose',l,'| badly hurt: practised',(downA/N).toFixed(1),'others',(downB/N).toFixed(1));}
