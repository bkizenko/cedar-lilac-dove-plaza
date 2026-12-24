/** Whole histories in the imagination alone: every people led by its own trained ruler, for centuries, in seconds. args: worlds years */
import '../src/game/strategy/instinct.ts';
import * as M from '../src/game/strategy/imagine.ts';import {randomCase} from './train-instinct/worlds.mjs';import {makeRng} from '../src/game/rulerCore.ts';
const [N,Y]=process.argv.slice(2).map(Number),NAMES=['Karesh','Ushesh','Nimila','Oreth','Urila'],tally={},ends=[];
for(let n=0;n<N;n++){const r=makeRng(n+77),{w}=randomCase(60000+n);w.p.forEach((q,i)=>{q.pop=8+6*r();q.food=q.pop;q.land=q.pop;q.beds=q.pop*1.2;q.towns=1;q.arms=1;q.renown=0;q.hold=.6;q.metal=0;q.tools=0;q.smith=false;});
 const mk=i=>{const h=randomCase(90000+n*50+i+Math.floor(r()*1e4)).heart;h.star=undefined;return h;},H=w.p.map((_,i)=>mk(i)),log=[],shot=n===0;const star=[],was=w.p.map(()=>({}));
 for(let t=0;t<Y*2;t++){for(let i=0;i<w.p.length;i++){const q=w.p[i];if(!q.alive)continue;if(r()<1/44){H[i]=mk(i);star[i]=undefined;} // a ruler dies and an heir with another heart takes over
   if(t%8===i%8||!star[i]){const p=M.chooseStar(w,i,H[i],M.PLAIN_CRAFT,{futures:0,ahead:12,blur:.2},n*999+t*7+i,star[i]);if(p.star!==star[i]){star[i]=p.star;if(shot)log.push([t/2,`${NAMES[i]} sets out to win by ${p.star}`]);}H[i].star=p.star;}
   const l=M.acts(w,i),u=M.urges(w,i,H[i],l),top=Math.max(...u);let s=0;const e=u.map(x=>{const y=Math.exp((x-top)*2);s+=y;return y;});let k=r()*s,a=l[0];for(let j=0;j<l.length;j++)if((k-=e[j])<=0){a=l[j];break;}
   tally[a.v]=(tally[a.v]||0)+1;const tgt=a.to>=0?{over:w.p[a.to].over,alive:w.p[a.to].alive}:null;M.live(w,i,M.perform(w,i,a,M.PLAIN_CRAFT,r),r);
   if(shot){if(a.v==='take')log.push([t/2,`${NAMES[i]} marches on ${NAMES[a.to]} and ${w.p[a.to].alive?'is thrown back':'takes it'}`]);if(a.v==='demand'&&w.p[a.to].over===i&&tgt.over!==i)log.push([t/2,`${NAMES[a.to]} bows to ${NAMES[i]}`]);if(q.fallen>(was[i].f??0)){was[i].f=q.fallen;log.push([t/2,`the ruler of ${NAMES[i]} is overthrown`]);}}}
  w.t=(w.t??0)+1;}
 if(shot)for(const [y,x] of log.slice(0,45))console.log('  year',y,x);ends.push(w.p.map((q,i)=>q.alive?`${NAMES[i]} ${Math.round(q.pop)}${q.over>=0?' (under '+NAMES[q.over]+')':''}`:'-').join(' '));}
for(const e of ends.slice(0,12))console.log(e);console.log(JSON.stringify(Object.fromEntries(Object.entries(tally).sort((a,b)=>b[1]-a[1]))));
