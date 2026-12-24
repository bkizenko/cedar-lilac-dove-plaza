/** Self-play: slow, careful thinking in made-up worlds, written down as lessons for the instinct. args: firstWorld seconds out.jsonl [net.json] */
import {appendFileSync,writeFileSync,readFileSync} from 'node:fs';
import {thinker,teach,senses,regards,acts,halfYear,luckOf,cloneSketch,can,keyOf,VERBS,PLAIN_CRAFT} from '../../src/game/strategy/imagine.ts';
import {randomCase} from './worlds.mjs';
const [first,seconds,out,netFile]=process.argv.slice(2);if(netFile)teach(JSON.parse(readFileSync(netFile)));writeFileSync(out,'');
const end=performance.now()+Number(seconds)*1000,r3=a=>a.map(x=>Math.round(x*1000)/1000);let k=Number(first),n=0;
while(performance.now()<end){const {w:w0,heart}=randomCase(k++);let w=w0;
 for(let life=0;life<4&&w.p[0].alive;life++){ // the same people thinks again as its world grows older
  const t=thinker(w,0,heart,{futures:1000,ahead:9,blur:.15},PLAIN_CRAFT,k*17+life);t.think(1e9);const steps=t.plan().steps,x=cloneSketch(w),L=luckOf(k*31+life);let buf='';
  for(let d=0;d<steps.length&&x.p[0].alive;d++){const list=acts(x,0),c=list.findIndex(a=>keyOf(a)===keyOf(steps[d]));
   if(c>=0){buf+=JSON.stringify({x:r3(senses(x,0,heart)),a:list.map(a=>[VERBS.indexOf(a.v),...(a.to>=0?r3(regards(x,0,a)):[])]),c})+'\n';n++;}
   halfYear(x,0,steps[d],PLAIN_CRAFT,L);}
  appendFileSync(out,buf);w=x;w.t=0;}
}
console.log('worlds',k-Number(first),'lessons',n);
