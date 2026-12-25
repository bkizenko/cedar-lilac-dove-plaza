/** Herding for rival societies that have a competence profile (rivalCompetence.ts).
 *
 * Why: on poor soil (grain factor about 0.23, roughly one site in three) fields cannot feed a village whatever its ability, and herding was
 * player-only (husbandry.ts runs pens, keepers and taming for team 0). A profiled rival now keeps a small herd of goats and sheep as society-level
 * bookkeeping: the herd is a saved head count, not pen entities, so nothing is rendered and no pen or keeper is simulated. The goods stay finite:
 *
 * - Animals come from the real wild stock. Taming picks a living wild goat or sheep within the rival's familiar ground (rivalForageReach), on a
 *   connected route, pays the same bait the player pays (herdRules(...).tamingFood, taken from the real larder with takeFoodLot) and, on success,
 *   retires that wild animal exactly as the player's taming does (hp 0, no carcass). A refusal keeps the bait spent and the animal wild.
 * - Increase needs two head of one species, free herd room and a fed larder, one birth per gestation interval (slower than a real herd of dams).
 * - Milk (goats only) and meat come from those head: milk at the species milk rate for the dams, meat is CARCASS_MEAT of the animal killed.
 *   Winter fodder is taken from the larder; if the larder cannot pay it, or the village is in famine, an animal is slaughtered instead.
 * - Economy ability scales the taming odds, how often an attempt is made, herd room and how quickly the herd increases. No ability adds goods.
 *
 * Since 2026-12-24 this is only for worlds without the shared village rules. In every new game a rival keeps real animals in real pens (herds/auto.ts), like the player.
 * A flock that an older save still has as a number walks into the first pen that people builds, one real animal for each head (settleHerd).
 *
 * Worlds without a profile (and every non-rival team) return at once, so legacy behaviour is exact. Pure and seeded: no Math.random. */
import {hash32,makeRng} from './rulerCore';
import {isRivalTeam} from './factions';
import {rivalProfile,type RivalHerdRecord} from './rivalCompetence';
import {rivalForageReach} from './rivalGrowth';
import {reserveSeconds,calendar,isDependent} from './settlement';
import {herdRules,herdGestation,herdMaturity} from './animalSpecies';
import {penAnimals,penPlacesOccupied,penPlacesReserved} from './husbandry';
import {surveyPenPasture} from './penPasture';
import {newFleece} from './sheep';
import {sharedAuto} from './autoScope';
import {PEN_RULES,herdsHaveRoom} from './penGeometry';
import {CARCASS_MEAT} from './hunting';
import {COMMONS,grazeHerd} from './commons';
import {yearSecondsOf} from './calendarPacing';
import {herdSalted} from './ladder/saltUses';
import {FOOD_KINDS,foodInventory,receiveFood,takeFoodLot} from './pantry';
import {recordSimulationEvent} from './simulationEvents';
import type {Game} from './sim';

export type RivalHerd=RivalHerdRecord;
/** Constants are guesses; scripts/rival-competence-balance.mjs reports their effect. */
export const RIVAL_HERD_RULES={
 species:['goat','sheep'] as const,
 /** most of a people's grown hands that follow the herds; hungry time without grass before an animal is lost; share of dams that raise a young one each round; share of the herd eaten in a year */
 herdingHands:.3,hungrySeconds:60,raise:.2,offtake:.18,
 /** herd room: base plus economy share, never past the player's own pen size */
 roomBase:3,roomEconomy:6,
 /** herding starts when the larder holds less than this many seconds of food */
 wantBelowSeconds:1800,
 minAdults:3,
 tameBase:.3,tameEconomy:.5,tameIntervalBase:140,noGameRetry:240,noBaitRetry:60,firstTameSeconds:45,
 breedSlow:1.5,breedEconomy:.6,breedNeedsSeconds:120,
 /** share of goats that are milking dams */
 damShare:.4,
 famineSeconds:150,cullEvery:30,keepBreeders:2,
 fodderShare:1,
 /** a wild boar is tamed with this share of a goat's odds (the same bait is paid either way) */
 boarTameShare:.6,
} as const;

/** The kind with most head (goats first on a tie), for culls and winter fodder. */
const biggest=(h:RivalHerd):HerdKind=>{const g=h.goat,s=h.sheep,p=h.pig??0;return g>=s&&g>=p?'goat':s>=p?'sheep':'pig';};
/** The kind that breeds next: as before, the larger of goats and sheep; a pair of pigs takes every third birth so a line can start beside a bigger herd. */
const breeder=(h:RivalHerd):HerdKind=>(h.pig??0)>=2&&h.born%3===0?'pig':h.goat>=h.sheep?'goat':'sheep';
export const rivalHerdRoom=(g:Game,team:number)=>{
 const p=rivalProfile(g,team);if(!p)return 0;
 // as many as their hands can take to grass: grass itself, not a number, sets the rest (commons.ts)
 return RIVAL_HERD_RULES.roomBase+Math.round(RIVAL_HERD_RULES.roomEconomy*p.economy)+COMMONS.headPerHerder*Math.floor(adults(g,team)*RIVAL_HERD_RULES.herdingHands);
};
export const rivalHerdOf=(g:Game,team:number):RivalHerd|undefined=>g.state.rivalCompetence?.herds?.[String(team)];
export const rivalHerdHead=(h:RivalHerd|undefined)=>h?h.goat+h.sheep+(h.pig??0):0;
type HerdKind='goat'|'sheep'|'pig';
/** The kind a wild animal becomes in a rival's herd: a boar becomes a pig. */
const kindOf=(wild:string):HerdKind=>wild==='boar'?'pig':wild as HerdKind;

function adults(g:Game,team:number){let n=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&!u.expedition)n++;return n;}
/** Pay `amount` food from the real larder as whole lots; false (and nothing taken) when it cannot be paid. */
function payFood(g:Game,team:number,amount:number):boolean{
 const stock=foodInventory(g.tribe(team)!);if(FOOD_KINDS.reduce((n,k)=>n+stock[k],0)+1e-9<amount)return false;
 let need=amount;for(const k of FOOD_KINDS){const n=Math.min(stock[k],need);if(n>0&&takeFoodLot(g,team,k,n))need-=n;if(need<1e-8)break;}
 const paid=amount-Math.max(0,need);if(paid>0)recordSimulationEvent(g,'food_consumed',team,'food',paid); // bait and fodder are eaten by the animals: keep the food ledger balanced
 return need<1e-8;
}
function slaughter(g:Game,team:number,h:RivalHerd,sp:HerdKind){
 h[sp]=(h[sp]??0)-1;h.culled++;receiveFood(g,team,CARCASS_MEAT[sp],'meat','production');
}
/** The nearest living wild goat or sheep (or boar, where populationVersion 1 lets a boar be tamed) on the rival's familiar ground with a connected route to the hall. */
function wildSource(g:Game,team:number){
 const boar=!!g.state.fauna;
 const hall=g.campOf(team),reach=rivalForageReach(g,team);
 let best:typeof g.state.wildlife[number]|undefined,bd=Infinity;
 for(const a of g.state.wildlife){
  if(a.hp<=0||a.carcass||!((RIVAL_HERD_RULES.species as readonly string[]).includes(a.species)||boar&&a.species==='boar'))continue;
  const d=Math.hypot(a.x-hall.x,a.z-hall.z);if(d>reach||d>=bd)continue;
  if(!g.workBoard.connected(g,hall.x,hall.z,a.x,a.z))continue;
  best=a;bd=d;
 }
 return best;
}

/** The counted flock becomes real animals as soon as there is a pen with room. True once none is left as a number. */
function settleHerd(g:Game,team:number,h:RivalHerd):boolean{
 for(const kind of ['goat','sheep','pig'] as const){
  let n=h[kind]??0;if(n<=0||kind==='sheep'&&g.state.sheepVersion!==1)continue;
  for(const pen of g.state.buildings){
   if(n<=0)break;if(pen.team!==team||pen.type!=='pen'||pen.hp<=0||!g.finished(pen))continue;
   const herd=penAnimals(g,pen.id);if(herd.some(a=>a.species!==kind)||penPlacesReserved(g,pen.id))continue;
   const rules=herdRules(kind),hp=kind==='pig'?4:2;let room=surveyPenPasture(g,pen).eligibleCapacity-penPlacesOccupied(g,pen.id);
   while(n>0&&room>=rules.places&&herdsHaveRoom(g.state,team)){
    const id=g.id(),x=pen.x+((id%5)-2)*pen.w*.15,z=pen.z+((id%7)-3)*pen.d*.1;
    (g.state.livestock??=[]).push({id,species:kind,x,y:g.height(x,z),z,facing:id%6,vx:0,vz:0,wanderT:id%4,fly:0,hp,maxHp:hp,scale:1,adultScale:1,team,pen:pen.id,sex:id%2?'female':'male',
     born:g.state.time-herdMaturity(kind,g.state),tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0,...(kind==='sheep'?{fleece:newFleece(1)}:{})});
    n--;room-=rules.places;h[kind]=n;
   }
  }
 }
 if(rivalHerdHead(h)>0)return false;delete g.state.rivalCompetence!.herds![String(team)];return true;
}
/** Run one rival's herd. Called from the rival's development review; all timing is in world seconds, so call frequency does not matter.
 * Returns true when something changed (a taming, birth, slaughter or milk delivery). */
export function tickRivalHerding(g:Game,team:number):boolean{
 const s=g.state.rivalCompetence,p=rivalProfile(g,team);
 if(!s||!p||!isRivalTeam(team)||!g.tribe(team)?.alive)return false;
 const R=RIVAL_HERD_RULES,now=g.state.time,key=String(team),reserve=reserveSeconds(g,team),hands=adults(g,team);
 let h=s.herds?.[key];const real=sharedAuto(g,team);
 if(real&&(!h||settleHerd(g,team,h)))return !!h;
 if(!h){
  if(hands<R.minAdults||reserve>=R.wantBelowSeconds)return false;
  h=(s.herds??={})[key]={goat:0,sheep:0,nextTame:now+R.firstTameSeconds,nextBreed:now,nextCull:now,last:now,milk:0,fodder:0,tamed:0,born:0,culled:0};
 }
 const dt=Math.min(30,Math.max(0,now-h.last));h.last=now;
 let changed=false;
 const head=()=>h!.goat+h!.sheep+(h!.pig??0),room=rivalHerdRoom(g,team);

 // Winter fodder: real larder food; if it cannot be paid, an animal is killed for meat instead of the herd quietly starving.
 if(head()>0&&dt>0&&calendar(g).phase===3){
  h.fodder+=(h.goat+h.sheep+(h.pig??0))*PEN_RULES.feedPerAnimalSecond*dt*R.fodderShare;
  while(h.fodder>=1){
   if(payFood(g,team,1))h.fodder-=1;
   else{h.fodder=0;const sp=biggest(h);if((h[sp]??0)>0){slaughter(g,team,h,sp);changed=true;}break;}
  }
 }
 // By day the herd goes out with its herders and eats real grass. Where there is none left within reach, animals waste away and are killed while there is still meat on them.
 if(head()>0&&dt>0&&calendar(g).phase!==3){
  const met=grazeHerd(g,team,head(),dt);h.hungry=Math.max(0,(h.hungry??0)+(met<.5?dt*(1-met):-dt));
  if(h.hungry>R.hungrySeconds*4){h.hungry=R.hungrySeconds*3;const sp=biggest(h);if((h[sp]??0)>0){slaughter(g,team,h,sp);changed=true;}}
 }else if(head()>0)grazeHerd(g,team,0,dt);
 // A herd is a larder on the hoof: some of the increase is eaten every year.
 if(head()>=10){h.eaten=(h.eaten??0)+head()*R.offtake*dt/yearSecondsOf(g.state);while(h.eaten>=1){h.eaten-=1;const sp=biggest(h);if((h[sp]??0)<=R.keepBreeders)break;slaughter(g,team,h,sp);changed=true;}}
 // Famine and over-stock: slaughter, keeping a breeding pair of the species where the village is not starving outright.
 if(head()>0&&now>=h.nextCull){
  const famine=reserve<R.famineSeconds,over=head()>room;
  if(famine||over){
   const sp=biggest(h);
   if((h[sp]??0)>(famine?0:R.keepBreeders)||over&&(h[sp]??0)>0){slaughter(g,team,h,sp);changed=true;}
   h.nextCull=now+R.cullEvery;
  }
 }
 // Milk: goat dams, at the species milk rate, only while a hand is free to milk.
 if(h.goat>0&&dt>0&&hands>0){
  h.milk+=Math.floor(h.goat*R.damShare)*herdRules('goat').milkPerSecond*dt*herdSalted(g,team);
  if(h.milk>=1){const n=Math.floor(h.milk);h.milk-=n;receiveFood(g,team,n,'milk','production');changed=true;}
 }
 // Increase: one birth per interval, from a real pair of one species, with room and a fed larder.
 if(!real&&now>=h.nextBreed){
  const sp=breeder(h);
  if((h[sp]??0)>=2&&head()<room&&reserve>=R.breedNeedsSeconds){
   const n=Math.min(room-head(),Math.max(1,Math.floor((h[sp]??0)/2*R.raise)));h[sp]=(h[sp]??0)+n;h.born+=n;changed=true;
   h.nextBreed=now+herdGestation(sp,g.state)*(R.breedSlow-R.breedEconomy*p.economy)/herdSalted(g,team);
  }else h.nextBreed=now+30;
 }
 if(real)return changed;
 // Taming: a wild animal from the real world, paid with real bait, odds and cadence by economy ability.
 if(!real&&now>=h.nextTame&&hands>=R.minAdults){
  if(head()>=room||reserve>=R.wantBelowSeconds&&head()>0)h.nextTame=now+R.tameIntervalBase;
  else{
   const wild=wildSource(g,team);
   if(!wild)h.nextTame=now+R.noGameRetry;
   else if(!payFood(g,team,herdRules(wild.species).tamingFood))h.nextTame=now+R.noBaitRetry;
   else{
    const roll=makeRng(hash32('rival-herd-tame',g.state.seed,team,wild.id,Math.floor(now)))();
    if(roll<(R.tameBase+R.tameEconomy*p.economy)*(wild.species==='boar'?R.boarTameShare:1)){
     const kind=kindOf(wild.species);h[kind]=(h[kind]??0)+1;h.tamed++;
     // retire the wild animal as player taming does: no carcass, so capture cannot also create a meal
     wild.hp=0;wild.carcass=undefined;
     for(const u of g.state.units)if(u.node===wild){u.node=null;if(u.order==='gather')u.order='idle';}
     g.state.wildlife=g.state.wildlife.filter(c=>c.id!==wild.id);
    }
    changed=true;
    h.nextTame=now+R.tameIntervalBase/(.4+p.economy)*(.8+.4*makeRng(hash32('rival-herd-next',g.state.seed,team,Math.floor(now)))());
   }
  }
 }
 return changed;
}
