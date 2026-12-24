import type {StartOptions} from './startOptions';

/** Reproducible locations in generation 21. No items, bonuses or scripted outcomes. */
export const VALLEYS=[
 {name:'Pine Strait',preset:'archipelago',seed:778,hint:'Fish close to shore. Save timber for a boat.'},
 {name:'Red Fells',preset:'highland',seed:134,hint:'Iron in the hills. Too wet for olives.'},
 {name:'Sungrass',preset:'steppe',seed:12345,hint:'Sparse trees. Forage before you build.'},
 {name:'Desert river',preset:'desert',seed:3,hint:'Farm the riverbank. Save timber for shelter.'},
] as const;
type Valley=typeof VALLEYS[number];
export function inValley(o:StartOptions,v:Valley){
 return o.seed===v.seed&&o.preset===v.preset&&o.gentleStart!==false;
}
export function selectValley(o:StartOptions,v:Valley):StartOptions{
 return {...o,seed:v.seed,preset:v.preset,gentleStart:true};
}
export function editValley(prev:StartOptions,next:StartOptions):StartOptions{
 if(VALLEYS.some(v=>inValley(prev,v))&&prev.preset!==next.preset)return {...next,seed:undefined};
 return next;
}

/** Climate cards never change the chosen terrain or pin a scenario seed. */
export function toggleRegion(o:StartOptions,v:Valley):StartOptions{
 return {...o,region:o.region===v.preset?undefined:v.preset};
}
