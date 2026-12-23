// random worlds shared by bench and training
import {mulberry32} from '../../src/game/rng.ts';
export function randomCase(seed){const r=mulberry32(seed*7919+3),R=(a,b)=>a+(b-a)*r(),k=2+Math.floor(r()*4);
 const w={t:0,p:Array.from({length:k},(_,id)=>{const pop=r()<.3?R(5,12):R(10,60),smith=r()<.55;return{id,smith,quiet:r()<.3?Math.floor(R(1,5)):0,seat:Array.from({length:k},()=>r()<.85),pop,food:pop*R(.1,2.2),land:pop*R(.4,1.4),wild:R(4,14),beds:pop*R(.9,1.5),ore:r()<.5?R(5,60):0,metal:r()<.5?R(0,12):0,wares:pop*R(0,.8),arms:pop*R(0,.25),tools:smith?R(0,.8):0,walls:r()<.3?R(0,1.2):0,renown:r()<.4?R(0,2):0,towns:pop>25&&r()<.5?1+Math.floor(R(1,4)):1,over:-1,alive:true,bold:r(),broken:0,far:id?R(.05,.8):0,trust:Array.from({length:k},()=>R(-.5,.6)),grudge:Array.from({length:k},()=>r()<.6?0:R(0,.6)),pact:Array(k).fill(false),met:Array(k).fill(true),
  hold:R(.3,.9),fallen:0,store:r()<.5?R(0,.8):0,water:r()<.3?R(0,.6):0,road:r()<.3?R(0,.6):0,cash:0,prized:r()<.6?R(.3,1.5):0,river:r()<.5,tin:r()<.3?R(0,1.5):0,tinOre:r()<.15?R(1,8):0};})};
 const heart={free:R(.6,1.2),safe:R(.2,1.4),people:R(.2,1.4),might:R(.1,1.5),plenty:R(.2,1.4),renown:R(.05,1.3),honour:R(0,1.2),rule:R(.4,1.3),win:R(1.2,2.6),star:['dominion','crossroads','plenty','legacy'][Math.floor(r()*4)]};return{w,heart};}
export const truthLen=10;
