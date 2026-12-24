/** Small fine things that go from hand to hand: sea shell, volcanic glass, amber, red ochre. Nobody can eat them. They say "we are friends, and you may come to me in a bad year".
 *  A people gives what its own land has, or passes on what came from further off, so a thing may end up among people who never met its makers. */
import type {Game} from '../sim';
import {peopleWay,yearOf,type Gift,type GiftKind} from './state';
import {habitatKindAt,riverDistance} from '../ecology';
import {rememberGift} from '../societyRelations';

export const GIFTS={/** years a gift keeps two peoples bound */binds:4,held:12,coast:90} as const;
export const GIFT_NAMES:Record<GiftKind,string>={shell:'sea shell',obsidian:'black glass',amber:'amber',ochre:'red ochre'};
/** What a people finds on its own land. */
export function ownGift(g:Game,team:number):GiftKind{
 const h=g.campOf(team);if(g.state.fish.some(n=>Math.hypot(n.x-h.x,n.z-h.z)<GIFTS.coast&&riverDistance(g,n.x,n.z)>25))return 'shell';
 const land=habitatKindAt(g,h.x,h.z);return land==='hills'?'obsidian':land==='forest'?'amber':'ochre';
}
function give(g:Game,from:number,to:number):Gift|null{
 const a=peopleWay(g,from),b=peopleWay(g,to);if(!a||!b)return null;const year=yearOf(g.state);
 // something from far away is the better present, if there is one to pass on that did not come from them
 const far=a.gifts?.find(q=>q.maker!==to&&q.maker!==from&&q.from!==to&&q.year<year),gift:Gift={kind:far?.kind??ownGift(g,from),from,maker:far?.maker??from,year};
 if(far)a.gifts=a.gifts!.filter(q=>q!==far);b.gifts=[...(b.gifts??[]).filter(q=>q.from!==from||q.maker!==gift.maker),gift].slice(-GIFTS.held);rememberGift(g,to,from);return gift;
}
/** Both sides give. Returns what each received. */
export function exchangeGifts(g:Game,a:number,b:number){const toB=give(g,a,b),toA=give(g,b,a);return{toA,toB};}
const holds=(g:Game,who:number,from:number)=>!!g.state.foragers?.peoples[who]?.gifts?.some(q=>q.from===from&&yearOf(g.state)-q.year<=GIFTS.binds);
/** Two peoples who hold each other's gifts help each other sooner and with less to spare. */
export const giftBound=(g:Game,a:number,b:number)=>holds(g,a,b)&&holds(g,b,a);
