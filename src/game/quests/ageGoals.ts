/**
 * One goal at a time for the age the player's people are in, from fired pots to another star. A goal is work really done, read from the same
 * counters the ages themselves use, so nothing is paid for or faked. Work done before the goal was offered counts, and a goal already met is never offered.
 */
import type {Game} from '../sim';
import {readCounter} from '../methods/insight';
import {closed,coloniesOf,starShipOf,starsProgress,STARS} from '../eras/solar/colony';
import {bedless,hardOf,trialsOf} from '../eras/solar/trials';
import {findsOf,placesOf} from '../eras/solar/finds';
import type {Quest} from './schema';

export type AgeGoal={/** kept in saves: never renumber */id:number;age:number;title:string;text:string;need:number;/** counters added together: any of these ways will do */ways?:readonly string[];count?:(g:Game)=>number;glory:string;mult:number;/** only on another world */away?:true};
const by=(id:number,age:number,title:string,need:number,ways:readonly string[],text:string,glory='surplusMilestone',mult=1):AgeGoal=>({id,age,title,need,ways,text,glory,mult});
export const AGE_GOALS:readonly AgeGoal[]=[
 by(1,0,'Fire your first pots',3,['practice:fireClay','practice:fireClayHand'],'A fired pot holds water and keeps mice out of the grain. Shape clay, let it dry, then fire it.','artPatronage'),
 by(2,0,'Sow two fields',2,['built:farm'],'Fields feed more people than gathering can, and they tie you to one place.'),
 by(10,1,'Pour bronze',3,['practice:castBronze','practice:castLeadedBronze','practice:castBronzeBlades'],'About nine parts copper to one of tin. It is harder than copper and it pours well. If you have no tin, trade for it.'),
 by(11,1,'Write down what you own',2,['practice:keepAccounts'],'The first writing we know of kept accounts: grain, beer, sheep, and who owed them.','scholarHosted'),
 by(20,2,'Work iron',4,['practice:smeltBlooms','practice:forgeBlooms','practice:smeltIron'],'Iron ore lies in far more places than tin does. The furnace gives a spongy bloom that must be hammered clean.'),
 by(21,2,'Break heavy ground',1,['practice:buildPlough','practice:shoeCarts'],'An iron share turns soil that a wooden one only scratches. Build a plough, or shoe your carts.'),
 by(30,3,'Strike your own coin',2,['practice:strikeSilver','practice:strikeCopper'],'Coins of one weight save weighing metal at every sale.','newTradeRoute'),
 by(31,3,'Teach the young',3,['practice:holdLessons'],'A craft known to one master dies with him. Hold lessons.','scholarHosted'),
 by(40,4,'Let wind and water grind',3,['practice:grindGrainWindmill','practice:grindGrainWatermill','practice:fullBroadcloth','practice:fullFelt'],'A mill does in an hour what takes many hands a day.'),
 by(41,4,'Copy a book',2,['practice:copyBook'],'Written by hand, one page after another, a book is months of work. Copy two.','scholarHosted'),
 by(50,5,'Print',2,['practice:printBooks','practice:printTeaching'],'With metal type a page is set once and printed hundreds of times.','scholarHosted'),
 by(51,5,'Run a blast furnace',2,['practice:smeltPigIron','practice:blastIron'],'Hot enough, iron runs like water and can be cast.'),
 by(60,6,'Blow steel',3,['practice:blowSteel'],'Air blown through molten iron burns out the carbon in minutes. Steel stops being rare.'),
 by(61,6,'Spin by machine',3,['practice:millCotton','practice:millWool'],'One mill makes the thread of hundreds of spinning wheels. Watch the hours your people work.','tradeVolumeMilestone'),
 by(70,7,'Put a tractor in the fields',1,['practice:buildTractor'],'One driver does the work of many hands. Those hands are free for other trades.'),
 by(71,7,'Take to the air',1,['practice:buildPlane'],'It needs an airfield, motor fuel and light engines.','artPatronage',1.5),
 by(80,8,'Run a reactor',2,['practice:tendReactor'],'A little fuel gives current for years. What is left over stays dangerous for far longer than that.','surplusMilestone',1.5),
 by(81,8,'Bury the waste',1,['practice:sealWaste'],'Spent fuel must lie under rock, away from water.','festival',2),
 by(82,8,'Launch a rocket',1,['practice:buildRocket'],'This is where the road off this world begins.','artPatronage',2),
 by(90,9,'Build a robot',1,['practice:buildRobot'],'It can drive the tractor while the driver sleeps.'),
 by(91,9,'Catch daylight',3,['practice:makePanels'],'Panels give current with no fuel. Ships and far towns depend on them.'),
 by(92,9,'Build a colony ship',1,['practice:buildShip'],'Rockets, panels, air tanks and food for the way.','wonderComplete',.5),
 {id:100,age:9,title:'Live on another world',need:1,count:g=>coloniesOf(g,0).filter(c=>c.people>=1).length,text:'Send a ship from the spaceport. Start with a near world that has ice: ice is water, air and fuel.',glory:'settleCity',mult:2},
 {id:101,age:10,title:'A town that needs nothing from home',need:1,count:g=>starsProgress(g,0).closed,text:'Its air, water and soil must go round and round without loss. Then it can live if the ships stop.',glory:'settleCity',mult:2},
 {id:102,age:10,title:`Live on ${STARS.worlds} worlds`,need:STARS.worlds,count:g=>starsProgress(g,0).worlds,text:'No two worlds are alike: one bakes, one freezes, and on some you live above the clouds.',glory:'settleCity',mult:3},
 {id:103,age:10,title:'Leave for another star',need:1,count:g=>starShipOf(g,0)?1:0,text:'Join the ships at the spaceport into one. Those who leave will not arrive; their children\'s children will.',glory:'wonderComplete',mult:2},
 {id:110,age:0,away:true,title:'A roof for everyone',need:1,count:g=>+(bedless(g)===0&&g.popNow(0)>=12),text:'Whoever has no bed under a dome sleeps outside in a suit. Build domes until twelve or more all have one.',glory:'surplusMilestone',mult:1},
 {id:111,age:0,away:true,title:'Eat what you grow',need:6,ways:['practice:growGreens'],text:'Nothing grows in the open here. Work the growing house, and keep nitrogen for its soil.',glory:'surplusMilestone',mult:1},
 {id:112,age:0,away:true,title:'See what is out there',need:1,count:g=>findsOf(g)?.seen.length??0,text:'Some places near the town are worth a walk. The town hall says where the nearest is. You can go yourself.',glory:'scholarHosted',mult:1},
 {id:113,age:0,away:true,title:'Be at home here',need:1,count:g=>{const h=hardOf(g.state);return +trialsOf(g.state).every(t=>t==='dust'||h.done[t]);},text:'This world wears people down in its own way. The town hall shows how, and what can be done about it.',glory:'surplusMilestone',mult:2},
 {id:114,age:0,away:true,title:'Know this ground',need:3,count:g=>Math.min(3,(findsOf(g)?.seen.length??0)+Math.max(0,3-placesOf(g).length)),text:'See three of the places worth a look. Ice, metal, a tunnel to live in: each makes life easier.',glory:'scholarHosted',mult:2},
 {id:115,age:0,away:true,title:'Twenty people',need:20,count:g=>g.popNow(0),text:'Children born here have never seen the old world. Give them homes, air and bread.',glory:'settleCity',mult:1},
 {id:116,age:0,away:true,title:'Need nothing from home',need:1,count:g=>+(!!g.state.away&&closed(g.state.away.town)),text:'Every batch of air, water and bread teaches people to lose less of it. When all three go round, the ships may stop.',glory:'settleCity',mult:3},
];
const goal=(id:number)=>AGE_GOALS.find(x=>x.id===id);
export function goalCount(g:Game,a:AgeGoal){return a.count?a.count(g):(a.ways??[]).reduce((n,c)=>n+readCounter(g,0,c),0);}
/** "2/3", for the card. */
export function goalProgress(g:Game,q:Pick<Quest,'kind'|'target'>):string|undefined{const a=q.kind==='ageGoal'?goal(q.target):undefined;return a&&`${Math.min(a.need,Math.floor(goalCount(g,a)))}/${a.need}`;}
/** Done when the work is done. Left behind only when the people are two ages further on. */
export function goalOutcome(g:Game,q:Pick<Quest,'target'>):'done'|'lapsed'|undefined{
 const a=goal(q.target);if(!a||!!a.away!==!!g.state.away)return 'lapsed';if(goalCount(g,a)>=a.need)return 'done';return !a.away&&(g.tribe(0)?.age??0)>a.age+1?'lapsed':undefined;
}
/** The first unmet goal of the age they are in. The road into space goes on in order, whatever the age is called. */
export function nextGoal(g:Game,skip:(id:number)=>boolean):AgeGoal|undefined{
 const age=g.tribe(0)?.age??0,away=!!g.state.away;return AGE_GOALS.find(a=>!!a.away===away&&(away||a.age===age||a.id>=100&&a.age<=age)&&!skip(a.id)&&goalCount(g,a)<a.need);
}
