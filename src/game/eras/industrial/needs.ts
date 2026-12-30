/** What a people that runs itself builds and works in the Industrial age: Auto and every rival by the same looks at the stores. */
import type {Batch,Look,Need} from '../../ages/runtime';
import type {INDUSTRIAL_BUILDINGS} from './table';
import {steamKnown} from '../steam';
import {modernOf} from '../modern';
import {armedMen,HANDS,onStrike} from './hands';
import {DRAINS,filth} from './drains';
type B=keyof typeof INDUSTRIAL_BUILDINGS;
const it=(c:Look,k:string)=>c.it[k]??0,works=(c:Look)=>c.has('cottonMill')+c.has('steelworks');
/** An engine nobody uses yet, and coal to feed it. */
const engine=(c:Look)=>steamKnown(c.g,c.team)&&it(c,'steamEngine')>works(c);
const worn=(c:Look)=>modernOf(c.g.state,c.team).strain>.55,struck=(c:Look)=>onStrike(c.g,c.team);
const fields=(c:Look)=>c.g.state.buildings.filter(b=>b.team===c.team&&b.type==='farm'&&b.hp>0).length;
/** Steel in store: a handful for rifles and engines, and from the age of motors on all that lorries, planes and ships are made of. */
export const steelWanted=(c:Look)=>{const age=c.g.tribe(c.team).age;return age>=10?80:age>=7?50:24;};
export const INDUSTRIAL_NEEDS:Record<B,Need>={
 cottonMill:c=>c.pop>=24&&engine(c)&&it(c,'coal')>=4&&(it(c,'cotton')>=12||it(c,'cleanWool')>=12),
 steelworks:c=>c.pop>=24&&engine(c)&&(it(c,'pigIron')>=8||c.iron>=80)&&it(c,'steel')<steelWanted(c)*.8,
 workersHall:c=>struck(c)||works(c)>0&&worn(c),
 drainWorks:c=>filth(c.g,c.team)>0&&(it(c,'brick')>=8||c.done('brickworks')),
 guanoDiggings:c=>c.pop>=20&&fields(c)>=2&&it(c,'guano')<8,
};
export const INDUSTRIAL_WORK:Record<B,Batch[]>={
 cottonMill:[{recipe:'millCotton',want:c=>it(c,'cloth')<20+c.pop/2},{recipe:'millWool',want:c=>it(c,'woolCloth')<14+c.pop/3}],
 steelworks:[{recipe:'blowSteel',want:c=>it(c,'pigIron')>=(c.g.tribe(c.team).age>=7?20:8)&&it(c,'steel')<steelWanted(c)},{recipe:'meltOldIron',want:c=>c.iron>=60&&it(c,'steel')<steelWanted(c)}],
 // coin first; armed men only where there is no coin and little patience
 workersHall:[{recipe:'payHands',want:struck},{recipe:'breakStrike',want:c=>struck(c)&&it(c,'coins')<12&&armedMen(c.g,c.team)>=HANDS.armed*2},{recipe:'shortHours',want:c=>worn(c)&&!struck(c)}],
 drainWorks:[{recipe:'layDrains',want:c=>filth(c.g,c.team)>0||c.pop>DRAINS.bear*.9&&modernOf(c.g.state,c.team).drains*DRAINS.serves<c.pop-DRAINS.bear*.8}],
 guanoDiggings:[{recipe:'digGuano',want:c=>it(c,'guano')<24}],
};
