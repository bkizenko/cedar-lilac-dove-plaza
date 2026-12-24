import {buildField,beginFight,rosterOf,tally,resultOf,plainField,STANDS,deployArmies,reinforce} from '../src/game/battleField.ts';
import {COMMAND_RULES} from '../src/game/fieldCommand.ts';
import {BATTLE_RULES} from '../src/game/strike.ts';
for(const kv of ('wingFoot=999,reserveFoot=999').split(',').filter(Boolean)){const [k,v]=kv.split('=');if(k in BATTLE_RULES)BATTLE_RULES[k]=+v;else COMMAND_RULES[k]=+v;}
const S='spearman',A='archer',W='swordsman',C='cavalry';
const P=t=>(t==='F'?'s:24,a:14,w:10':t==='B'?'s:70,a:40,w:20,c:20':t).split(',').map(x=>{const [k,n]=x.split(':');return{type:{s:S,a:A,w:W,c:C,h:'hoplite',p:'pikeman',g:'arquebusier',r:'rifleman',f:'fieldGun'}[k],count:+n};});
const sum={};const only='field/F field/s:24 field/a:16,s:16 hill/F ford/F defend/F//none land/F//none boat/F//none'.split(' ').flatMap(x=>Array(+(16)).fill(x));let cache={};
for(const spec of only){
 const [place,mine,theirs,mode='attack',bold='1',age='2',sk]=spec.split('/');const set=plainField();set.place=place;set.bold=+bold;set.age=+age;set.armies[0].groups=P(mine);set.armies[1].groups=P(theirs||mine);if(sk)[set.armies[0].skill,set.armies[1].skill]=sk.split(':').map(Number);
 const key=place+bold+age;let g=cache[key];if(!g||g.state.buildings.length)g=cache[key]=buildField(set);else{g.state.paused=true;deployArmies(g,set);}
 g.banner=()=>{};g.onSfx=()=>{};beginFight(g,set);const r=rosterOf(g);
 if(mode==='attack')g.issueAssault();if(mode==='advance')g.issueMove(STANDS[place].theirs.x,STANDS[place].theirs.z,true);
 if(mode==='flank'){const cav=r.mine.filter(u=>u.type===C||u.type===W);g.clearSelect();for(const u of cav)g.selectEntity(u,true);const t=STANDS[place];g.issueMove(t.mine.x+34,(t.mine.z+t.theirs.z)/2-6);}
 const seen=new Set(),why={},at=[];let met=null,end=null,half=null,flanked=false,t0=performance.now(),n=0;const hp=l=>l.reduce((q,u)=>q+Math.max(0,u.hp),0),h0=hp(r.mine),h1=hp(r.theirs);
 while(n<220*10){g.step(.1);n++;const t=g.state.time-r.startedAt;
  if(met===null&&(hp(r.mine)<h0*.97||hp(r.theirs)<h1*.97))met=t;
  if(mode==='flank'&&!flanked&&t>11){flanked=true;g.clearSelect();for(const u of r.mine)if(u.hp>0)g.selectEntity(u,true);g.issueAssault();}
  for(const u of g.state.units)if(u.rout&&!seen.has(u)){seen.add(u);const k=(u.team?'F':'M')+':'+u.rout.why;why[k]=(why[k]||0)+1;at.push([u.team?'F':'M',t-met|0,(u.hp/u.maxHp).toFixed(1)].join(''));}
  end=resultOf(g);if(end)break;}
 const m=tally(r.mine),f=tally(r.theirs),x=t=>`${t.up}up ${t.ran}ran ${t.fell}fell`;
 const Z=sum[spec]??={won:0,lost:0,open:0,sec:0,mu:0,fu:0};if(end){end.won?Z.won++:Z.lost++;Z.sec+=g.state.time-r.startedAt-met;}else Z.open++;Z.mu+=m.up;Z.fu+=f.up;if(!true)console.log(spec.padEnd(34),end?(end.won===null?'DRAW':end.won?'WON ':'LOST'):'NOEND','met',met?.toFixed(0),'fight',end?(g.state.time-r.startedAt-met).toFixed(0)+'s':'-','| me',x(m),'| foe',x(f),'|',end?.why??'','| ms/tick',((performance.now()-t0)/n).toFixed(0));if(process.env.V)console.log('   ',JSON.stringify(why),at.join(' '));
}

import test from 'node:test';test('study',()=>{throw Error('wingFoot=999,reserveFoot=999\n'+Object.entries(sum).map(([k,z])=>'T '+k.padEnd(24)+' won '+z.won+' lost '+z.lost+' open '+z.open+' sec '+(z.sec/((z.won+z.lost)||1)).toFixed(0)+' up '+(z.mu/16).toFixed(0)+'/'+(z.fu/16).toFixed(0)).join('\n'));});
