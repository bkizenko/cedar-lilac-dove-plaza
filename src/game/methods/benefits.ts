/** What a method lets people do, in plain words after "can now". Built from the method's own effect, so a new row needs nothing here. */
import type {MethodDef} from './schema';
import {BUILDINGS,UNITS} from '../constants';
import {PRODUCTION_RECIPES} from '../production';

const GATE:Record<string,string>={
 'ride:fight':'fight from horseback','steam:toy':'make a ball that steam spins','building:pumpHouse':'pump flooded pits dry by steam','woods:coppice':'cut woods so that they shoot again','write:seals':'mark whose goods are whose','write:tallies':'keep tallies of stores and dues','building:tabletHouse':'write lists in a tablet house','recipe:writeLetters':'send letters to far towns','write:alphabet':'read and write, more of us',
 'mine:copper':'dig copper ore and melt it into metal','mine:iron':'dig iron ore and smelt it','coinage':'strike coins','press:oliveOil':'press oil and wine','facing':'face walls with cut stone',
 'recipe:dressStone':'cut and face stone','bridge:trestle':'build longer bridges on posts','bridge:arch':'build stone arch bridges','bridge:truss':'build long timber bridges','bridge:suspension':'hang rope bridges',
 'farm:field.rotation':'rest the soil by changing crops','farm:field.fallowing':'rest tired fields','farm:field.manuring':'feed fields with manure','farm:field.ploughing':'plough deep for a bigger harvest','farm:field.seedSaving':'sow the best seed','farm:food.granaryCare':'keep grain dry for longer',
 'ride:horseback':'ride horses','ride:tack':'ride with saddles','siege:ladder':'climb walls with ladders','siege:ram':'break gates with a ram','siege:tower':'build siege towers','siege:catapult':'throw stones at walls','siege:trebuchet':'throw great stones at walls','siege:mantlet':'carry screens against arrows','siege:ramp':'heap a way over a wall','siege:mine':'dig under walls','siege:ballista':'throw heavy bolts','siege:pavise':'stand behind tall shields','siege:bombard':'break stone walls with powder','siege:cannon':'batter walls with iron balls','siege:mortar':'throw shot over walls','siege:heavyGun':'shell walls from afar','siege:railGun':'shell forts from the railway',
 'shipClass:sailboat':'sail trading boats','shipClass:trader':'build bigger trading ships','shipClass:merchantman':'build decked trading ships','shipClass:cog':'build cogs that carry far more','shipClass:galleon':'build galleons','shipClass:steamer':'send steam ships',
 'keel.timber':'lay strong keels','deck.planked':'build ships with closed holds',
};
const lower=(s:string)=>s?s[0].toLowerCase()+s.slice(1):s;
export function methodBenefit(d:MethodDef):string{
 const e=d.effect;
 if(e.kind==='openBuilding'){const n=e.types.map(t=>BUILDINGS[t]?.name.toLowerCase()).filter(Boolean)[0];return n?`build ${/^[aeiou]/.test(n)?'an':'a'} ${n}`:'build something new';}
 if(e.kind==='openUnit'){const n=e.types.map(t=>(UNITS as Record<string,{name?:string}>)[t]?.name).filter(Boolean)[0];return `train ${n?lower(n)+' troops':'new troops'}`;}
 if(e.kind==='openRecipe')return lower(PRODUCTION_RECIPES[e.recipes[0]]?.name??'make something new');
 const keys=e.kind==='openGate'?e.gates:e.kind==='openSection'?e.sections:[];for(const k of keys)if(GATE[k])return GATE[k];
 for(const k of keys){const[kind,id]=k.split(':');if(kind==='building'&&BUILDINGS[id as keyof typeof BUILDINGS]){const n=lower(BUILDINGS[id as keyof typeof BUILDINGS].name);return `build ${/^[aeiou]/.test(n)?'an':'a'} ${n}`;}if(kind==='recipe'&&PRODUCTION_RECIPES[id as keyof typeof PRODUCTION_RECIPES])return lower(PRODUCTION_RECIPES[id as keyof typeof PRODUCTION_RECIPES].name);}
 return 'work better';
}
