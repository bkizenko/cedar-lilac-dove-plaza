/** Does a general's learning pay? The rival host leads itself; ours is told once to attack. The same arms on both sides unless the row says otherwise. args: fights [name] */
import {beginFight,buildField,plainField,rosterOf} from '../src/game/battleField.ts';import {mulberry32} from '../src/game/rng.ts';
const N=Number(process.argv[2]??6),only=process.argv[3]??'',G=(...a)=>{const o=[];for(let i=0;i<a.length;i+=2)o.push({type:a[i],count:a[i+1]});return o;};
const same=(name,age,...a)=>[name,age,G(...a),G(...a)];
const rows=[same('page default',2,'spearman',24,'archer',14,'swordsman',10),same('bronze spears and bows',1,'spearman',24,'archer',12),['iron foot against bows',2,G('spearman',20,'archer',24),G('spearman',26,'hoplite',12)],same('classical foot',3,'hoplite',36,'archer',10),['medieval archers',4,G('swordsman',26,'cavalry',10),G('swordsman',14,'archer',30)],['medieval against horse',4,G('spearman',16,'cavalry',18),G('spearman',34,'archer',10)],same('pike and shot',5,'pikeman',30,'arquebusier',14)];
// Both homes lie equally far behind, or runners of one side come back and those of the other do not. What counts is the exchange: who is struck down, badly hurt or running after 100 s of fighting.
const out=us=>us.filter(u=>u.hp<=0||u.prisoner||u.hp<u.maxHp*.35||u.rout).length,hurt=us=>us.reduce((n,u)=>n+1-Math.max(0,u.prisoner?0:u.hp)/u.maxHp,0);
for(const [name,age,mine,theirs] of rows){if(!name.includes(only))continue;for(const mode of (process.argv[4]??'now').split(',')){globalThis.__v=mode;let w=0,l=0,mo=0,to=0,mh=0,th=0;
 for(let i=1;i<=N;i++){const old=Math.random;Math.random=mulberry32(i*97);try{const set=plainField();set.age=age;set.armies[0].groups=mine;set.armies[1].groups=theirs;const g=buildField(set),r=rosterOf(g),c=g.campOf(1),m=g.campOf(0);c.x=m.x;c.z=8-(m.z-88);beginFight(g,set);g.clearSelect();for(const u of r.mine)u.selected=true;
  for(let k=0;k<1000;k++){g.state.paused=false;if(k===40)g.issueAssault();g.step(.1);}
  const a=hurt(r.mine),b=hurt(r.theirs);if(b<a*.9)w++;else if(a<b*.9)l++;mo+=out(r.mine);to+=out(r.theirs);mh+=a;th+=b;}finally{Math.random=old;}}
 console.log(name,'|',mode,'| rival better',w+'/'+N,'worse',l,'| out of it: ours',(mo/N).toFixed(1),'rival',(to/N).toFixed(1),'| health lost: ours',(mh/N).toFixed(1),'rival',(th/N).toFixed(1));}}
