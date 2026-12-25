/** What arrows do to people who stand, walk, run and swerve: wounds per shot and per half minute. Eight bowmen of the same skill, eight marks that never fall. args: skill 0..5 */
import {arenaField} from '../src/game/combatArena.ts';
const skill=Number(process.argv[2]??0);
function trial(name,place,move){
 const g=arenaField(),s=g.state,F=.1;g.makeHostile?.(2);const bows=[],marks=[];
 for(let i=0;i<8;i++){const a=g.spawnUnit('archer',0,(i-3.5)*2,0);a.militia=true;a.order='hold';a.speed=0;a.combatXP=6*skill**2;a.ageT=1800*25;bows.push(a);const [x,z]=place(i),m=g.spawnUnit('spearman',x,z,2);m.militia=true;m.hp=m.maxHp=1e6;m.order='hold';m.facing=-Math.PI/2;delete m.shield;marks.push(m);}
 let shots=0;const fire=g.fireArrow.bind(g);g.fireArrow=(a,b)=>{shots++;if(a.arrows!==undefined)a.arrows=24;return fire(a,b);};
 for(let k=0;k<300;k++){s.time+=F;g.navBudget=4;for(const [i,m] of marks.entries()){const ox=m.x,oz=m.z;move?.(m,i,k*F);m.vx=(m.x-ox)/F;m.vz=(m.z-oz)/F;m.y=g.height(m.x,m.z);}for(const a of bows){a.combatXP=6*skill**2;g.combatAI(a,F);}g.updateProjectiles(F);}
 const hurt=marks.reduce((n,m)=>n+m.maxHp-m.hp,0);console.log(name.padEnd(26),'shots',shots,'wounds',hurt.toFixed(0),'per shot',(hurt/Math.max(1,shots)).toFixed(2));return hurt;
}
const row=(d)=>i=>[d,(i-3.5)*2];
trial('stand at 8 m',row(8));trial('stand at 14 m',row(14));trial('stand at 20 m',row(20));
trial('walk across at 14 m',row(14),(m,i,t)=>{m.z=(i-3.5)*2+Math.sin(t*.35)*8;});
trial('run across at 16 m',row(16),(m,i,t)=>{const p=(t*7.4+i*3)%32;m.z=p<16?p-8:24-p;});
trial('swerve at 14 m',row(14),(m,i,t)=>{m.z=(i-3.5)*2+Math.sin(t*3+i)*1.6;});
trial('come on at a run',row(21),(m,i,t)=>{m.x=21-(t%3)*6;});
