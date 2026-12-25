import type {Game} from './sim';
import type {Building} from './types';
import {PRODUCTION_RECIPES} from './production';
import {yearSecondsOf} from './calendarPacing';
import {reserveSeconds} from './settlement';
import {AGE_NAMES} from './ladder/industry';
import {AGE_DEEDS,type AgeDeed,type AgeDeedKey} from './achievementAges';
/** Read-only derivation of what a society has achieved, from state the sim already records. Pure: it never writes the sim, never
 * touches the RNG and allocates nothing the sim keeps. Every achievement is a measured fact about ONE society (`team`), so the same
 * table answers for the player, rival tribes, civs and breakaway halls (principle 1). The ten starter ones keep their Steam api names
 * (desktop/steam/achievements.mjs; scripts/achievements.test.mjs checks they agree); the rest are in-game only.
 * Kinds: 'deed' (earned by doing), 'shame' (a thing a people did that it should not be proud of; shown, never hidden, never rewarded). */
export type AchievementKey=
 |'FIRST_WINTER'|'FIRST_COAT'|'FIRST_TRADE'|'FIRST_BREAD'|'FIRST_WOOL_CLOTH'|'FIRST_BEER'|'FIRST_COPPER'|'FIRST_BRONZE'|'FIRST_IRON'|'FIRST_COINS'
 |'FIRST_FIRE'|'FIRST_FIELD'|'FIRST_GRAIN'|'FIRST_POT'|'FIRST_LEATHER'|'FIRST_SMOKE'|'FIRST_DAIRY'|'FIRST_SALT'|'FIRST_BEAST'|'FIRST_WELL'|'FIRST_BOAT'|'FIRST_BRIDGE'
 |'WALLED'|'FIRST_STONE_WALL'|'SECOND_HALL'|'FIRST_MARKET'|'FIRST_WATERWORK'|'FIRST_MILL'|'FIRST_WONDER'|'MET_STRANGERS'|'TRADE_PARTNERS'
 |'THREE_WINTERS'|'TEN_YEARS'|'POP_25'|'POP_50'|'POP_100'|'POP_200'|'YEAR_OF_FOOD'|'ARMED_BAND'
 |'AGE_BRONZE'|'AGE_IRON'|'AGE_CLASSICAL'|'AGE_MEDIEVAL'|'AGE_RENAISSANCE'|'AGE_INDUSTRIAL'|'AGE_ELECTRIC'
 |'FIRST_DYE'|'FIRST_GLASS'|'FIRST_BOOK'|'FIRST_STEEL'|'FIRST_STEAM'|'FIRST_CURRENT'
 |'LAST_OF_ITS_KIND'|'NO_HUNGER'|'AGE_ATOMIC'|'AGE_INFORMATION'|'AGE_SOLAR'|AgeDeedKey;
export type AchievementKind='deed'|'shame';
export type AchievementGroup='Hearth'|'Land and craft'|'Buildings'|'People and trade'|'Ages'|'Shame';
export type AchievementFact={key:AchievementKey;/** Steam api name; absent = in-game only */apiName?:string;title:string;text:string;group:AchievementGroup;kind:AchievementKind;hidden:boolean;/** the age it belongs to, 0 Stone .. 10 Solar */age:number;derive:(g:Game,team:number)=>boolean;/** same test on a prepared context (one pass for the whole table) */test:(c:Ctx)=>boolean};

/** One society's facts, gathered once per review so forty conditions cost one pass over its buildings. */
export type Ctx={g:Game;team:number;blds:Building[];done:Building[];practised:Set<string>;/** services held to the end: a play, a lesson, a moot leaves no goods */held:Set<string>};
const doneOf=(c:Ctx,...types:string[])=>c.done.some(b=>types.includes(b.type));
const countOf=(c:Ctx,...types:string[])=>c.done.reduce((n,b)=>n+(types.includes(b.type)?1:0),0);
const made=(c:Ctx,...recipes:string[])=>recipes.some(r=>c.practised.has(r));
/** The player's production ledger is the older, wider record (it also sees goods made by hand outside a practised recipe), so it still counts for team 0. */
const ledger=(c:Ctx,ledgerName:'produced'|'foodOutputsProduced',k:string)=>c.team===0&&(((c.g.state.production?.metrics as Record<string,Record<string,number|undefined>|undefined>|undefined)?.[ledgerName]?.[k])||0)>0;
const age=(c:Ctx)=>c.g.tribe(c.team)?.age||0;
const alive=(c:Ctx)=>c.g.state.units.some(u=>u.team===c.team&&u.hp>0);
const yearsIn=(c:Ctx,y:number)=>c.g.state.time>=yearSecondsOf(c.g.state)*y&&alive(c);
const partners=(c:Ctx)=>{const s=new Set<number>();for(const o of c.g.state.tradeNeeds?.offers??[])if(o.phase==='complete'){if(o.from===c.team)s.add(o.to);else if(o.to===c.team)s.add(o.from);}return s;};
const wallSections=(c:Ctx)=>countOf(c,'palisade','stonewall');

type Def=Omit<AchievementFact,'derive'|'test'|'hidden'|'kind'|'group'|'age'>&{age?:number;group:AchievementGroup;kind?:AchievementKind;hidden?:boolean;derive:(c:Ctx)=>boolean};
/** Which age the older deeds belong to; what is not named here is of the first years. */
const AGE_OF:Partial<Record<string,number>>={FIRST_COPPER:1,FIRST_BRONZE:1,FIRST_WOOL_CLOTH:1,FIRST_COINS:1,FIRST_IRON:2,FIRST_STONE_WALL:2,FIRST_MILL:2,FIRST_DYE:2,FIRST_MARKET:3,FIRST_WATERWORK:3,FIRST_WONDER:1,WALLED:1,ARMED_BAND:1,SECOND_HALL:1,POP_50:1,POP_100:3,POP_200:4,TRADE_PARTNERS:1,FIRST_STEEL:4,FIRST_GLASS:5,FIRST_BOOK:5,FIRST_STEAM:6,FIRST_CURRENT:7};
const def=(d:Def):AchievementFact=>({hidden:false,age:AGE_OF[d.key]??0,...d,kind:d.kind??'deed',test:d.derive,derive:(g,team)=>d.derive(contextOf(g,team))});
const ageDef=(key:AchievementKey,level:number,text:string):AchievementFact=>def({key,title:`The ${AGE_NAMES[level]} Age`,text,group:'Ages',age:level,derive:c=>age(c)>=level});

const leavesGoods=(id:string)=>{const r=(PRODUCTION_RECIPES as unknown as Record<string,{outputs?:object;foodOutputs?:object;food?:number}|undefined>)[id];return !!r&&(Object.keys(r.outputs??{}).length>0||Object.keys(r.foodOutputs??{}).length>0||(r.food??0)>0);};
const ageDeed=(d:AgeDeed):AchievementFact=>def({key:d.key as AchievementKey,title:d.title,text:d.text,age:d.age,group:d.kind==='shame'?'Shame':d.built?'Buildings':d.made&&!d.held?'Land and craft':'People and trade',kind:d.kind,derive:c=>!!d.made&&made(c,...d.made)||!!d.held?.some(r=>c.held.has(r))||!!d.built&&doneOf(c,...d.built)});
export function contextOf(g:Game,team:number):Ctx{
 const blds=g.state.buildings.filter(b=>b.team===team&&b.hp>0),practised=new Set<string>(),held=new Set<string>();
 for(const [id,p] of Object.entries(g.tribe(team)?.productionPractice??{})){if(p&&p.batches>0&&p.usefulOutputs>0)practised.add(id);else if(p&&p.failedBatches>0&&!leavesGoods(id))held.add(id);}
 return{g,team,blds,done:blds.filter(b=>g.finished(b)),practised,held};
}
export const ACHIEVEMENT_FACTS:readonly AchievementFact[]=Object.freeze([
 // ----- the starter ten (Steam) -----
 def({key:'FIRST_WINTER',apiName:'ACH_FIRST_WINTER',title:'Through the Cold',text:'Live to see the first winter, with someone of yours still breathing.',group:'Hearth',
  // The clock has reached the first winter (three seasons in) and someone of ours is still alive.
  derive:c=>yearsIn(c,.75)}),
 def({key:'FIRST_COAT',apiName:'ACH_FIRST_COAT',title:'Warm Backs',text:'Make a coat from hide or wool.',group:'Land and craft',derive:c=>ledger(c,'produced','hideCoat')||ledger(c,'produced','woolCoat')||made(c,'sewHideCoat','sewWoolCoat','sewFeltCoat')}),
 def({key:'FIRST_TRADE',apiName:'ACH_FIRST_TRADE',title:'A Fair Exchange',text:'Finish a trade with another people.',group:'People and trade',
  derive:c=>partners(c).size>0||(c.team===0&&(c.g.state.tradeNeeds?.teams.find(t=>t.team===0)?.completed||0)>0)}),
 def({key:'FIRST_BREAD',apiName:'ACH_FIRST_BREAD',title:'Daily Bread',text:'Bake bread.',group:'Land and craft',derive:c=>ledger(c,'foodOutputsProduced','bread')||made(c,'bakeBread','bakeBreadOven','bakeBreadDouble','bakeBreadBulk')}),
 def({key:'FIRST_WOOL_CLOTH',apiName:'ACH_FIRST_WOOL_CLOTH',title:'On the Loom',text:'Weave wool into cloth.',group:'Land and craft',derive:c=>ledger(c,'produced','woolCloth')||made(c,'weaveWool')}),
 def({key:'FIRST_BEER',apiName:'ACH_FIRST_BEER',title:'Something to Raise',text:'Brew beer.',group:'Land and craft',derive:c=>ledger(c,'foodOutputsProduced','smallBeer')||ledger(c,'foodOutputsProduced','beer')||made(c,'brewSmallBeer','brewBeer')}),
 def({key:'FIRST_COPPER',apiName:'ACH_FIRST_COPPER',title:'Red Metal',text:'Smelt copper.',group:'Land and craft',derive:c=>ledger(c,'produced','copperMetal')||made(c,'smeltCopper')}),
 def({key:'FIRST_BRONZE',apiName:'ACH_FIRST_BRONZE',title:'The Alloy Age',text:'Cast bronze.',group:'Land and craft',derive:c=>ledger(c,'produced','bronze')||made(c,'castBronze','castLeadedBronze')}),
 def({key:'FIRST_IRON',apiName:'ACH_FIRST_IRON',title:'Dark Metal',text:'Reduce a bloom of iron.',group:'Land and craft',derive:c=>ledger(c,'produced','ironBloom')||made(c,'smeltIron')}),
 def({key:'FIRST_COINS',apiName:'ACH_FIRST_COINS',title:'Struck in Copper',text:'Hold struck coins in the stores.',group:'People and trade',hidden:true,
  // Coins are a stored item struck from copper; a poll cannot see coins minted and spent inside one interval.
  derive:c=>(c.g.tribe(c.team)?.items?.coins||0)>0}),
 // ----- hearth and the first years -----
 def({key:'FIRST_FIRE',title:'First Fire',text:'Keep a finished hearth burning.',group:'Hearth',derive:c=>doneOf(c,'hearth')}),
 def({key:'THREE_WINTERS',title:'Three Winters',text:'Still here after the third winter begins.',group:'Hearth',derive:c=>yearsIn(c,2.75)}),
 def({key:'TEN_YEARS',title:'A Decade',text:'Ten years of the calendar, and the people still stand.',group:'Hearth',derive:c=>yearsIn(c,10)}),
 def({key:'POP_25',title:'A Band of Twenty-Five',text:'Twenty-five living people.',group:'Hearth',derive:c=>c.g.popNow(c.team)>=25}),
 def({key:'POP_50',title:'Fifty Mouths',text:'Fifty living people.',group:'Hearth',derive:c=>c.g.popNow(c.team)>=50}),
 def({key:'POP_100',title:'A Hundred Hearths',text:'One hundred living people.',group:'Hearth',derive:c=>c.g.popNow(c.team)>=100}),
 def({key:'POP_200',title:'A Great People',text:'Two hundred living people.',group:'Hearth',derive:c=>c.g.popNow(c.team)>=200}),
 def({key:'YEAR_OF_FOOD',title:'A Full Granary',text:'Hold food enough for a year and a half of eating.',group:'Hearth',derive:c=>reserveSeconds(c.g,c.team)>=1.5*yearSecondsOf(c.g.state)}),
 def({key:'NO_HUNGER',title:'A Year without Hunger',text:'Nobody misses a meal for a whole year.',group:'Hearth',derive:c=>{const f=c.g.state.achievements?.fed?.[String(c.team)];return f!==undefined&&c.g.state.time-f>=yearSecondsOf(c.g.state)&&alive(c);}}),
 def({key:'ARMED_BAND',title:'A Band in Arms',text:'Hold ten spears, bows or blades.',group:'Hearth',derive:c=>{const t=c.g.tribe(c.team);return !!t&&(t.spears||0)+(t.bows||0)+(t.blades||0)>=10;}}),
 // ----- land and craft -----
 def({key:'FIRST_FIELD',title:'The First Furrow',text:'Finish a field.',group:'Land and craft',derive:c=>doneOf(c,'farm')}),
 def({key:'FIRST_GRAIN',title:'Threshed and Winnowed',text:'Thresh or winnow a real grain harvest.',group:'Land and craft',derive:c=>made(c,'threshCerealHand','threshCerealFloor','winnowCerealHand','winnowCerealFloor','grindGrain','grindGrainStation')}),
 def({key:'FIRST_POT',title:'Fired Clay',text:'Fire a clay pot.',group:'Land and craft',derive:c=>made(c,'fireClayHand','fireClay')}),
 def({key:'FIRST_LEATHER',title:'Tanned Hide',text:'Tan a hide into leather.',group:'Land and craft',derive:c=>made(c,'tanHide')}),
 def({key:'FIRST_SMOKE',title:'Smoked and Kept',text:'Smoke or dry meat or fish to keep it.',group:'Land and craft',derive:c=>made(c,'smokeMeat','smokeFish','manualSmokeMeat','manualSmokeFish','airDryMeat','airDryFish')}),
 def({key:'FIRST_DAIRY',title:'From the Dairy',text:'Make curd or fermented milk.',group:'Land and craft',derive:c=>made(c,'strainCulturedCurd','fermentMilk')}),
 def({key:'FIRST_SALT',title:'A Loaf of Salt',text:'Boil brine down to salt.',group:'Land and craft',derive:c=>made(c,'boilBrine')}),
 def({key:'FIRST_BEAST',title:'A Beast Tamed',text:'Bring a wild animal into the herd.',group:'Land and craft',derive:c=>(c.g.tribe(c.team)?.domestication?.successes||0)>0}),
 def({key:'FIRST_DYE',title:'Colour on Cloth',text:'Dye cloth blue or purple.',group:'Land and craft',derive:c=>made(c,'dyeBlueCloth','dyePurpleCloth')}),
 def({key:'FIRST_GLASS',title:'A Pane of Glass',text:'Blow a glass pane.',group:'Land and craft',derive:c=>made(c,'blowGlass')}),
 def({key:'FIRST_BOOK',title:'The Written Word',text:'Press paper or bind a book.',group:'Land and craft',derive:c=>made(c,'pressPaper','bindBook')}),
 def({key:'FIRST_STEEL',title:'Steel',text:'Carburize iron into steel.',group:'Land and craft',derive:c=>made(c,'carburizeSteel')}),
 def({key:'FIRST_STEAM',title:'Fire and Water Working',text:'Cast a steam engine.',group:'Land and craft',derive:c=>made(c,'castSteamEngine')}),
 def({key:'FIRST_CURRENT',title:'Current',text:'Cast a dynamo.',group:'Land and craft',derive:c=>made(c,'castDynamo')}),
 // ----- buildings -----
 def({key:'FIRST_WELL',title:'Water from the Ground',text:'Finish a well.',group:'Buildings',derive:c=>doneOf(c,'well')}),
 def({key:'FIRST_BOAT',title:'Afloat',text:'Launch a boat.',group:'Buildings',derive:c=>(c.g.state.boats??[]).some(b=>b.team===c.team&&b.hp>0)||Object.values(c.g.tribe(c.team)?.boatPractice?.built??{}).some(n=>(n||0)>0)}),
 def({key:'FIRST_BRIDGE',title:'Across the Water',text:'Finish a bridge.',group:'Buildings',derive:c=>doneOf(c,'bridge')}),
 def({key:'WALLED',title:'Village Walled',text:'Close the town inside a wall with a gate.',group:'Buildings',
  derive:c=>(c.g.state.mind?.teams[String(c.team)]?.ring?.closedAt!==undefined)||(wallSections(c)>=24&&doneOf(c,'gate'))}),
 def({key:'FIRST_STONE_WALL',title:'Wall of Stone',text:'Raise a stone wall.',group:'Buildings',derive:c=>doneOf(c,'stonewall')}),
 def({key:'SECOND_HALL',title:'A Second Hearth',text:'Hold two finished halls.',group:'Buildings',derive:c=>countOf(c,'townhall')>=2}),
 def({key:'FIRST_MARKET',title:'A Place to Haggle',text:'Finish a market.',group:'Buildings',derive:c=>doneOf(c,'market')}),
 def({key:'FIRST_WATERWORK',title:'Water Brought',text:'Finish a cistern, aqueduct or canal.',group:'Buildings',derive:c=>doneOf(c,'cistern','greatCistern','aqueduct','canal')}),
 def({key:'FIRST_MILL',title:'Wind and Wheel',text:'Finish a watermill or windmill.',group:'Buildings',derive:c=>doneOf(c,'watermill','windmill')}),
 def({key:'FIRST_WONDER',title:'A Work for the Ages',text:'Finish a wonder.',group:'Buildings',derive:c=>(c.g.state.wonders??[]).some(r=>r.team===c.team&&r.fallen===undefined&&!r.project)}),
 // ----- people and trade -----
 def({key:'MET_STRANGERS',title:'A Stranger\'s Hand',text:'Meet another people.',group:'People and trade',derive:c=>c.team===0?(c.g.state.contacts?.length||0)>0:(c.g.state.contacts?.includes(c.team)||false)}),
 def({key:'TRADE_PARTNERS',title:'Three Hearths Trade',text:'Finish trades with three different peoples.',group:'People and trade',derive:c=>partners(c).size>=3}),
 // ----- ages, by practice (the age flips only when the practice is there; see advancement.ts) -----
 ageDef('AGE_BRONZE',1,'Reach the Bronze Age.'),ageDef('AGE_IRON',2,'Reach the Iron Age.'),ageDef('AGE_CLASSICAL',3,'Reach the Classical Age.'),ageDef('AGE_MEDIEVAL',4,'Reach the Medieval Age.'),
 ageDef('AGE_RENAISSANCE',5,'Reach the Renaissance.'),ageDef('AGE_INDUSTRIAL',6,'Reach the Industrial Age.'),ageDef('AGE_ELECTRIC',7,'Reach the Electric Age.'),
 ageDef('AGE_ATOMIC',8,'Reach the Atomic Age.'),ageDef('AGE_INFORMATION',9,'Reach the Information Age.'),ageDef('AGE_SOLAR',10,'Reach the Solar Age.'),
 ...(AGE_DEEDS as readonly AgeDeed[]).map(ageDeed),
 // ----- shame -----
 def({key:'LAST_OF_ITS_KIND',title:'The Last of Its Kind',text:'Your hunters took the last wild animal of a species. It will not come back.',group:'Shame',kind:'shame',
  derive:c=>Object.values(c.g.state.fauna?.extinct??{}).some(e=>e.by===c.team)}),
]);
const BY_KEY=new Map<string,AchievementFact>(ACHIEVEMENT_FACTS.map(a=>[a.key,a]));
export const achievementFact=(key:string)=>BY_KEY.get(key);
/** Keys whose condition currently holds for `team` (default the player). Never throws. */
export function achievementsFor(g:Game,team:number):AchievementKey[]{
 const out:AchievementKey[]=[];let c:Ctx;try{c=contextOf(g,team);}catch{return out;}
 for(const a of ACHIEVEMENT_FACTS){try{if(a.test(c))out.push(a.key);}catch{/* a malformed old save must not break the observer */}}
 return out;
}
/** Keys whose condition currently holds for team 0. Never throws. */
export function unlockedAchievements(g:Game):AchievementKey[]{return achievementsFor(g,0);}
