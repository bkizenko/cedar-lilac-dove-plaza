/** How a fight sounds. The combat rules say what happened and where (`game.onSfx('fight:hit',{x,z},{weapon,target})`); this file
 *  picks the recordings, and keeps a crowd from turning into noise. Pure: no audio, no clock, no game. Played by proceduralAudio.ts. */
import {FIGHT_CLIPS,FIGHT_LEVEL,type FightClip} from './fightClips';
export type FightDetail={weapon?:string;target?:string;team?:number;/** a strong blow, or a big group */heavy?:boolean};
export const FIGHT_EVENTS=['fight:swing','fight:hit','fight:block','fight:bow','fight:arrow','fight:cry','fight:roar','fight:hurt','fight:fall','fight:run','fight:horse','fight:horn','fight:whiz'] as const;
export type FightEvent=typeof FIGHT_EVENTS[number];
/** Names the rules used before the fight had its own. */
const OLD:Record<string,FightEvent>={hit:'fight:hit',bow:'fight:bow',death:'fight:fall',horn:'fight:horn',pillage:'fight:horn'};
export const fightEvent=(name:string):FightEvent|null=>(FIGHT_EVENTS as readonly string[]).includes(name)?name as FightEvent:Object.hasOwn(OLD,name)?OLD[name]:null;
export type FightPart={clip:FightClip;gain:number;/** seconds after the event */at:number;/** 1 = as recorded */rate:number};
const part=(clip:FightClip,gain=1,at=0,rate=1):FightPart=>({clip,gain,at,rate});
const EDGED=new Set(['sword','axe','knife','spear']),HEAVY=new Set(['club','axe','tool']);
const ON:Record<string,FightClip>={flesh:'flesh',hide:'hide',wood:'wood',bone:'bone',metal:'metal',stone:'stone',shield:'shield'};
/** What one event is made of, before anything else that is sounding is considered. */
export function fightParts(e:FightEvent,d:FightDetail={}):FightPart[]{
 const w=d.weapon??'tool',t=d.target??'flesh',big=d.heavy?1.15:1;
 switch(e){
  case 'fight:swing':return w==='sling'||w==='gun'?[]:[part(HEAVY.has(w)||w==='spear'?'swingHeavy':'swingLight',big)];
  case 'fight:hit':{
   if(w==='arrow'||w==='sling')return w==='arrow'?fightParts('fight:arrow',d):[part(t==='flesh'?'bone':ON[t]??'stone',.8,0,1.12)];
   const at=ON[t]??'flesh',edge=EDGED.has(w)&&(at==='flesh'||at==='hide');
   // A club is a dull blow, a blade opens the hide, metal only rings where there is metal on both sides.
   const body=part(edge?'cut':at,big,0,w==='club'||w==='fist'?.93:w==='knife'?1.08:1);
   return at==='metal'&&w!=='sword'?[part('metal',.55*big),part('wood',.8*big)]:w==='fist'?[{...body,gain:.75}]:[body];}
  case 'fight:block':return w==='sword'&&t!=='wood'&&t!=='shield'?[part('metal',.8*big)]:[part(t==='wood'?'wood':'shield',big)];
  case 'fight:bow':return [part('bow'),part('arrowFly',.9,.04)];
  case 'fight:arrow':return [part(t==='wood'||t==='shield'||t==='bone'?'arrowWood':t==='flesh'||t==='hide'?'arrowFlesh':'arrowGround')];
  case 'fight:cry':return [part('cry',.9)]; // four men recorded in a room (tools/sfx/voices.py); never slowed or sped up by much, or they turn into monsters
  case 'fight:roar':return [part('roar',big),part('run',big,.2),part('shield',.6*big,.45,.92)];
  case 'fight:hurt':return [part('hurt',.7)];
  case 'fight:fall':return [part('fall',1,.16)];
  case 'fight:run':return [part('run',d.heavy?1.25:1,0,d.heavy?.95:1)];
  case 'fight:horse':return [part('hooves',d.heavy?1.2:1)];
  case 'fight:horn':return [part('horn')];
  case 'fight:whiz':return [part('arrowFly',d.heavy?1.1:1.5,0,d.heavy?1.7:1.12)];
 }
}
export const FIGHT_MIX={/** recordings that may sound together */voices:22,windowSeconds:.5,/** blows in the window before each one gets softer, and before the crowd takes over */softAfter:5,crowdAfter:6,scrapEvery:.9,
 /** loudness (dB A, before the effects slider) that everything together stays under. The music sits at about -13.5 on the same scale. */ceiling:-11.5,trim:1.9,nearMetres:14,farMetres:150} as const;
const M=FIGHT_MIX;
/** Voices, blows and arrows each keep their own count; a horn and a charge are never crowded out. */
const GROUP:Record<FightClip,'blow'|'shot'|'voice'|'feet'|'call'>={swingLight:'blow',swingHeavy:'blow',wood:'blow',hide:'blow',flesh:'blow',cut:'blow',bone:'blow',metal:'blow',stone:'blow',shield:'blow',bow:'shot',arrowFly:'shot',arrowWood:'shot',arrowGround:'shot',arrowFlesh:'shot',cry:'voice',hurt:'voice',fall:'voice',run:'feet',hooves:'feet',roar:'call',horn:'call',scrap:'feet'};
const GAP:Record<FightClip,number>={swingLight:.07,swingHeavy:.07,wood:.035,hide:.035,flesh:.035,cut:.035,bone:.035,metal:.06,stone:.05,shield:.04,bow:.05,arrowFly:.09,arrowWood:.05,arrowGround:.06,arrowFlesh:.05,cry:.7,hurt:1.1,fall:.12,run:.45,hooves:.45,roar:1.2,horn:2.5,scrap:1.4};
export const FIGHT_CAP:Record<'blow'|'shot'|'voice'|'feet'|'call',number>={blow:8,shot:6,voice:6,feet:4,call:2};
export type FightVoice={clip:FightClip;take:number;start:number;length:number;gain:number;pan:number;rate:number;delay:number;/** Hz: far fights lose their edge */cut:number};
type Live={until:number;power:number;group:string};
/** Decides what is really played. Give it every event; it returns the few recordings to start now. */
export class FightMixer{
 private live:Live[]=[];private lastAt=new Map<FightClip,number>();private lastTake=new Map<FightClip,number[]>();
 private blows:{t:number;g:number;pan:number}[]=[];private nextScrap=0;
 private rand:()=>number;constructor(rand:()=>number){this.rand=rand;}
 /** the listener stands in the fight: more at once, and what is near is loud */close=false;
 get active(){return this.live.length;}
 busy(now:number){return this.live.some(v=>v.until>now);}
 /** space: how loud and where, from emitterGain; metres: distance to the listener */
 plan(e:FightEvent,d:FightDetail|undefined,space:{gain:number;pan:number;dist:number},now:number):FightVoice[]{
  const out:FightVoice[]=[];this.live=this.live.filter(v=>v.until>now);if(space.gain<.02)return out;
  const blow=e==='fight:hit'||e==='fight:block'||e==='fight:swing';
  if(blow){this.blows=this.blows.filter(b=>b.t>now-M.windowSeconds);if(e!=='fight:swing')this.blows.push({t:now,g:space.gain,pan:space.pan});}
  const n=this.blows.length,crowded=n>M.crowdAfter;
  if(blow&&crowded&&now>=this.nextScrap){ // many at once: feet and arms stand for them
   this.nextScrap=now+M.scrapEvery;const g=this.blows.reduce((s,b)=>s+b.g,0)/n,pan=this.blows.reduce((s,b)=>s+b.pan*b.g,0)/Math.max(.001,g*n);
   const near={gain:g,pan:pan*.6,dist:space.dist};{const v=this.voice(part('run',Math.min(1.15,.6+n/40)),near,now);if(v)out.push(v);}
  }
  if(blow&&crowded&&(e==='fight:swing'||this.rand()>Math.min(.3,M.softAfter*.4/n)))return out;
  const soft=blow&&n>M.softAfter?Math.sqrt(M.softAfter/n):1;
  for(const p of fightParts(e,d)){const v=this.voice({...p,gain:p.gain*soft},space,now);if(v)out.push(v);}
  return out;
 }
 private voice(p:FightPart,space:{gain:number;pan:number;dist:number},now:number):FightVoice|null{
  const at=now+p.at,last=this.lastAt.get(p.clip);if(last!==undefined&&at-last<GAP[p.clip])return null;
  const group=GROUP[p.clip];if(group!=='call'&&this.live.length>=M.voices*(this.close?1.6:1)||this.live.filter(v=>v.group===group).length>=FIGHT_CAP[group]+(this.close?2:0))return null;
  let gain=p.gain*space.gain*M.trim*(.82+.36*this.rand());
  // Whatever is already sounding uses up room (a roar or a horn only a little, or it would silence the fight): the newcomer takes what is left under the ceiling, or stays away.
  const room=10**((M.ceiling+(this.close?3:0))/10)-this.live.reduce((s,v)=>s+v.power*(v.group==='call'?.3:1),0),want=10**(FIGHT_LEVEL[p.clip]/10)*gain*gain;
  if(want>room){if(room<want*.06)return null;gain*=Math.sqrt(room/want);}
  const all=FIGHT_CLIPS[p.clip],used=this.lastTake.get(p.clip)??[];let take=Math.floor(this.rand()*all.length)%all.length;
  while(used.includes(take))take=(take+1)%all.length;
  used.push(take);if(used.length>Math.min(3,all.length-1))used.shift();this.lastTake.set(p.clip,used);
  const [start,length]=all[take],voice=GROUP[p.clip]==='voice'&&p.clip!=='fall'||p.clip==='roar',rate=voice?.98+.04*this.rand():p.rate*(.94+.12*this.rand());
  this.lastAt.set(p.clip,at);this.live.push({until:at+length/rate,power:Math.min(want,Math.max(0,room)),group});
  return {clip:p.clip,take,start,length,gain,pan:space.pan,rate,delay:p.at+Math.min(.25,space.dist/340),cut:Math.round(1500+8500/(1+(space.dist/45)**2))};
 }
}
