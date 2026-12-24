/**
 * Woodland residents (WLD-17): a few small wild groups live in the forest outside every claim: a hermit, foragers, hunters, woodcutters.
 * They are placed once, from the world seed alone (hashed positions beside real trees; no map random stream is touched), and are
 * seen only on explored ground. A player unit standing close can greet them, give a gift, trade point-barter, drive them off (needs
 * armed people), invite one to join, or, for a hermit who trusts us, learn from them (a method lesson). Nothing is spawned for show:
 * a person who joins is a real worker, and goods change hands from real stores.
 */
import {arriveClothed} from '../clothingGuide';
import type {Game} from '../sim';
import type {Unit,ResKind} from '../types';
import {hash32} from '../rulerCore';
import {lifeEvent} from '../communities';
import {registerSocietyEventHook} from '../extensions';
import {methodsOn,grantMethodInsight,methodWorking} from '../methods/state';
import {LEARNED_METHODS} from '../methods/defs';
import {NB_RULES as R,type NeighboursState,type WoodlandGroup,type WoodlandKind} from './schema';
import {takeGoods,giveGoods} from './requests';

export const WOODLAND_DEFS:Record<WoodlandKind,{label:string;size:[number,number];wants:ResKind;gives:ResKind;rate:number;names:string[]}>={
 hermit:{label:'A hermit',size:[1,1],wants:'food',gives:'stone',rate:1,names:['the Ash Hermit','the Lone Woman of the Beeches','the Old Cairn-keeper']},
 foragers:{label:'Forager family',size:[3,5],wants:'wood',gives:'food',rate:1.5,names:['the Bramble Family','the Hazel Folk','the Root-gatherers']},
 hunters:{label:'Hunters',size:[2,4],wants:'stone',gives:'food',rate:1.5,names:['the Stag Hunters','the Moss-cloaks','the Trail Brothers']},
 woodcutters:{label:'Woodcutters',size:[2,4],wants:'food',gives:'wood',rate:1.5,names:['the Coppice Clan','the Charcoal Burners','the Axe Folk']},
};
const near=(g:Game,x:number,z:number,r=R.reach):Unit[]=>g.state.units.filter(u=>u.team===0&&u.hp>0&&Math.hypot(u.x-x,u.z-z)<=r);
const ARMED=new Set(['spearman','archer','swordsman','cavalry','hoplite','pikeman','arquebusier','warden','ranger']);

/** Pure: where the woodland groups sit. Hashed from the seed, beside real trees, away from camps, halls and each other. */
export function woodlandSpots(g:Game):{x:number;z:number;kind:WoodlandKind;size:number;name:string;hostile:boolean;trust:number}[]{
 const trees=g.world.trees;if(!trees.length)return[];
 const half=g.world.size/2-R.woodEdge,camps=[...(g.state.campSites??[]),...g.world.camps],halls=g.state.buildings.filter(b=>b.type==='townhall'),out:{x:number;z:number;kind:WoodlandKind;size:number;name:string;hostile:boolean;trust:number}[]=[];
 const want=R.woodMin+hash32('wood-count',g.state.seed)%(R.woodMax-R.woodMin+1);
 for(let k=0;k<R.woodTries&&out.length<want;k++){
  const tr=trees[hash32('wood-tree',g.state.seed,k)%trees.length],a=(hash32('wood-ang',g.state.seed,k)%628)/100,x=Math.round((tr.x+Math.cos(a)*5)*10)/10,z=Math.round((tr.z+Math.sin(a)*5)*10)/10;
  if(Math.abs(x)>half||Math.abs(z)>half||g.height(x,z)-g.waterAt(x,z)<1.2)continue;
  if(camps.some(c=>Math.hypot(c.x-x,c.z-z)<R.woodFromCamp)||halls.some(h=>Math.hypot(h.x-x,h.z-z)<R.woodFromHall)||out.some(o=>Math.hypot(o.x-x,o.z-z)<R.woodSpacing))continue;
  if(trees.filter(t=>Math.abs(t.x-x)<14&&Math.abs(t.z-z)<14).length<4)continue; // real forest, not a lone tree
  const kind=(['hermit','foragers','hunters','woodcutters'] as const)[hash32('wood-kind',g.state.seed,k)%4],d=WOODLAND_DEFS[kind],hostile=kind!=='hermit'&&hash32('wood-hostile',g.state.seed,k)%R.hostileOneIn===0;
  out.push({x,z,kind,size:d.size[0]+hash32('wood-size',g.state.seed,k)%(d.size[1]-d.size[0]+1),name:d.names[hash32('wood-name',g.state.seed,k)%d.names.length],hostile,trust:hostile?0:.1});
 }
 return out;
}
export function placeWoodland(g:Game,st:NeighboursState){
 if(st.placed)return;st.placed=true;
 for(const s of woodlandSpots(g)){if(st.woodland.length>=R.maxWoodland)break;st.woodland.push({id:st.nextWoodId++,kind:s.kind,name:s.name,x:s.x,z:s.z,size:s.size,status:'wild',trust:s.trust,hostile:s.hostile});}
}
export type WoodlandAction='greet'|'gift'|'trade'|'drive'|'invite'|'learn';
export type WoodlandOption={id:WoodlandAction;label:string;blocked?:string;note:string};
const live=(w:WoodlandGroup)=>w.status==='wild'||w.status==='friend';
const hasFood=(g:Game,n:number)=>g.tribe(0).food>=n;
/** What the player may do with a group right now, each with its cost and any reason it cannot be done. Pure. */
export function woodlandOptions(g:Game,w:WoodlandGroup):WoodlandOption[]{
 if(!live(w))return[];
 const d=WOODLAND_DEFS[w.kind],here=near(g,w.x,w.z),armed=here.filter(u=>ARMED.has(u.type)).length,now=g.state.time;
 const away=here.length?undefined:'Send someone to stand beside them first.';
 const stock=(r:ResKind,n:number)=>(r==='food'?g.tribe(0).food:g.tribe(0)[r])>=n?undefined:`You need ${n} ${r==='food'?'food':r}.`;
 const out:WoodlandOption[]=[];
 out.push({id:'greet',label:'Greet them',blocked:away??(w.hostile?'They will not hear you until you offer a gift.':w.greetedAt!==undefined&&now-w.greetedAt<R.greetCooldown?'You have just spoken.':undefined),note:'Trust rises a little.'});
 out.push({id:'gift',label:`Give ${R.giftFood} food`,blocked:away??stock('food',R.giftFood),note:w.hostile?'A gift is the only way to quieten them.':'A gift builds trust.'});
 if(w.kind!=='hermit')out.push({id:'trade',label:`Trade ${R.tradeGive} ${d.wants==='food'?'food':d.wants} for ${Math.floor(R.tradeGive*d.rate)} ${d.gives==='food'?'food':d.gives}`,blocked:away??(w.hostile?'They will not trade yet.':w.trust<.2?'They do not trust you enough to trade.':stock(d.wants,R.tradeGive)??(w.tradedAt!==undefined&&now-w.tradedAt<R.tradeCooldown?'They have just traded.':undefined)),note:'Point-barter, no words needed.'});
 if(w.kind==='hermit')out.push({id:'learn',label:'Ask what they know',blocked:away??(w.learned?'They have told you what they will.':w.trust<R.friendTrust?'They will not talk of their craft to a stranger.':!methodsOn(g)?'Nothing to learn it into in this game.':undefined),note:'A lesson in healing or herb-craft, once.'});
 out.push({id:'invite',label:'Invite one to join you',blocked:away??(w.trust<R.joinTrust?'They are not close enough to you.':g.popNow(0)>=g.popCap(0)?'There is no room in the village.':undefined),note:'A real person walks to your hall.'});
 out.push({id:'drive',label:'Drive them off',blocked:away??(armed<2?'You need at least two armed people beside them.':undefined),note:'They leave their cache. Other woodland folk will hear of it.'});
 return out;
}
function methodForHermit(g:Game):string|undefined{
 const pool=LEARNED_METHODS.filter(m=>(m.family==='heal'||m.family==='food')&&!methodWorking(g,0,m.id)).sort((a,b)=>a.id<b.id?-1:1);
 return pool[0]?.id;
}
export function woodlandAct(g:Game,id:number,action:WoodlandAction):{ok:boolean;reason:string}{
 const st=g.state.neighbours;if(!st)return{ok:false,reason:'Woodland folk are off in this game.'};
 const w=st.woodland.find(x=>x.id===id);if(!w||!live(w))return{ok:false,reason:'They are gone.'};
 const o=woodlandOptions(g,w).find(x=>x.id===action);if(!o)return{ok:false,reason:'They cannot be asked that.'};if(o.blocked)return{ok:false,reason:o.blocked};
 const d=WOODLAND_DEFS[w.kind],now=g.state.time,bump=(v:number)=>{w.trust=Math.max(0,Math.min(1,w.trust+v));if(w.trust>=R.friendTrust&&w.status==='wild')w.status='friend';};
 switch(action){
  case 'greet':w.greetedAt=now;bump(.1);return{ok:true,reason:`${w.name} nod, still watchful.`};
  case 'gift':if(!takeGoods(g,0,'food',R.giftFood))return{ok:false,reason:'You cannot spare it.'};w.hostile=false;bump(.2);lifeEvent(g,0,`A gift of food left for ${w.name}`,w.x,w.z);return{ok:true,reason:`${w.name} take it. They look less hostile.`};
  case 'trade':{if(!takeGoods(g,0,d.wants,R.tradeGive))return{ok:false,reason:'You cannot spare it.'};const n=Math.floor(R.tradeGive*d.rate);giveGoods(g,0,d.gives,n);w.tradedAt=now;bump(.03);return{ok:true,reason:`Traded ${R.tradeGive} for ${n}.`};}
  case 'learn':{const m=methodForHermit(g);w.learned=true;if(m){grantMethodInsight(g,0,m,.3,'lesson',{summary:`${w.name} showed your people their craft`});st.stats.hints++;lifeEvent(g,0,`${w.name} teach a lesson`,w.x,w.z);return{ok:true,reason:'A lesson learned.'};}return{ok:true,reason:'They have nothing new for you.'};}
  case 'invite':{const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall)return{ok:false,reason:'You have no hall for them to walk to.'};
   const u=g.spawnUnit('worker',w.x,w.z,0);arriveClothed(g,u);u.order='move';u.tx=hall.x+4;u.tz=hall.z+4;u.recalled=true;u.homeHall=hall.id;u.workReason=`Walking in from the woods (${w.name})`;
   w.size=Math.max(0,w.size-1);w.joinedCount=(w.joinedCount??0)+1;if(w.size<=0){w.status='joined';w.closedAt=now;}g.workBoard.reset();lifeEvent(g,0,`One of ${w.name} comes to live with you`,w.x,w.z);return{ok:true,reason:'They come in from the trees.'};}
  case 'drive':{const n=Math.max(2,w.size*2);giveGoods(g,0,d.gives,n);w.status='driven';w.closedAt=now;
   for(const o of st.woodland)if(o!==w&&live(o)&&Math.hypot(o.x-w.x,o.z-w.z)<260)o.trust=Math.max(0,o.trust-.1);lifeEvent(g,0,`${w.name} driven from the woods`,w.x,w.z);return{ok:true,reason:`They flee and leave ${n} ${d.gives==='food'?'food':d.gives} behind.`};}
 }
}
/** Woodland groups the player may see: placed groups on explored ground. */
export const visibleWoodland=(g:Game)=>(g.state.neighbours?.woodland??[]).filter(w=>live(w)&&g.exploredAt(w.x,w.z));
export function tickWoodland(g:Game){const st=g.state.neighbours;if(st&&!st.placed&&g.state.time>=1)placeWoodland(g,st);}
registerSocietyEventHook('neighbours:fell',(g,ev)=>{const st=g.state.neighbours;if(!st||ev.kind!=='societyFell')return;if(!st.fallen.includes(ev.team)){st.fallen.push(ev.team);while(st.fallen.length>R.maxFallen)st.fallen.shift();}});
