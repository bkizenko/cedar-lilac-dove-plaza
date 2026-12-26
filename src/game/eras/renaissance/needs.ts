/** What a people that runs itself builds and works in the Renaissance: Auto and every rival by the same looks at the stores. */
import {ironWanted} from '../../ages/metalWork';
import type {Batch,Look,Need} from '../../ages/runtime';
import type {RENAISSANCE_BUILDINGS} from './table';
import {deposit} from '../../ladder/ground';
import {modernOf} from '../modern';
import {pitWater,PIT} from '../industrial/pit';
import {debtsOf,armyPay,lenderFor} from './debt';
import {breedsSickness,OCEAN} from './ocean';
import {DUNG,freshFloors,heapOf} from './dung';
import {strifeOf} from './print';
import {serviceOn} from '../../ages/serving';
type B=keyof typeof RENAISSANCE_BUILDINGS;
const it=(c:Look,k:string)=>c.it[k]??0,modern=(c:Look)=>modernOf(c.g.state,c.team);
export const atWar=(c:Look)=>c.g.state.tribes.some(t=>t.id!==c.team&&t.id!==3&&t.alive&&c.g.isFoe(c.team,t.id));
/** Powder is wanted by whoever has gunmen, or a drill yard and a foe. */
const powderWanted=(c:Look)=>c.done('barracks')&&it(c,'gunpowder')<(atWar(c)?40:16);
const oreHere=(c:Look)=>it(c,'silverLeadOre')>=12||!!deposit(c.g,c.team,'silverLead');
/** Peoples across the sea that breed a sickness we have never had. */
const strangers=(c:Look)=>!breedsSickness(c.g,c.team)&&c.g.state.tribes.some(t=>{if(t.id===c.team||t.id===3||!t.alive||c.g.isFoe(c.team,t.id)||!breedsSickness(c.g,t.id)||c.g.state.modern?.seasoned['sea:'+t.id]?.includes(c.team))return false;const a=c.g.campOf(c.team),b=c.g.campOf(t.id);return Math.hypot(a.x-b.x,a.z-b.z)>=OCEAN.far;});
const pits=(c:Look)=>c.g.state.buildings.filter(b=>b.team===c.team&&b.type==='coalPit'&&b.hp>0);
const wet=(c:Look)=>pits(c).some(b=>pitWater(c.g,b.id)>=PIT.full-PIT.hew);
export const RENAISSANCE_NEEDS:Record<B,Need>={
 saltpetreWorks:c=>c.pop>=16&&(powderWanted(c)&&it(c,'saltpetre')<12||it(c,'guano')>=12),
 powderMill:c=>powderWanted(c)&&it(c,'saltpetre')>=12&&it(c,'sulphur')>=2,
 coalPit:c=>c.pop>=16&&it(c,'coal')<30,
 mercuryWorks:c=>c.pop>=18&&it(c,'sulphur')>=4&&it(c,'mercury')<2&&(oreHere(c)||c.done('silverYard')),
 silverYard:c=>c.pop>=16&&oreHere(c)&&(it(c,'mercury')>=1||c.done('mercuryWorks')||it(c,'sulphur')>=4),
 printShop:c=>c.pop>=20&&(it(c,'paper')>=6||it(c,'cloth')>=10),
 countingHouse:c=>c.pop>=20&&(armyPay(c.g,c.team)>it(c,'coins')&&lenderFor(c.g,c.team)!==null||it(c,'coins')>=140),
 lazaret:c=>c.done('dock')&&c.lots.bread>=16&&strangers(c),
 cottonGround:c=>c.pop>=20&&(c.done('cottonMill')||c.g.state.buildings.some(b=>b.type==='cottonMill'&&b.hp>0)),
};
export const RENAISSANCE_WORK:Record<B,Batch[]>={
 // fields first: the heap goes to powder only when there is enough for both, or a foe is at the door
 saltpetreWorks:[{recipe:'spreadGuano',want:c=>!powderWanted(c)&&(heapOf(c.g,c.team)??99)<30},{recipe:'leachGuano',want:c=>powderWanted(c)&&it(c,'saltpetre')<24},
  {recipe:'workNitreBeds',want:c=>powderWanted(c)&&it(c,'saltpetre')<24&&(atWar(c)||(heapOf(c.g,c.team)??99)>=DUNG.bed*3)},
  {recipe:'digFloors',want:c=>atWar(c)&&powderWanted(c)&&it(c,'saltpetre')<12&&freshFloors(c.g,c.team)>0}],
 powderMill:[{recipe:'millPowder',want:powderWanted}],
 coalPit:[{recipe:'pumpPit',want:wet},{recipe:'bailPit',want:c=>wet(c)&&it(c,'coal')<20},{recipe:'hewIronstone',want:c=>it(c,'ironOre')<24&&it(c,'coal')>=20&&ironWanted(c)},{recipe:'hewCoal',want:c=>it(c,'coal')<30+c.pop/2}],
 mercuryWorks:[{recipe:'roastPaid',want:c=>it(c,'mercury')<2&&it(c,'coins')>=24},{recipe:'roastForced',want:c=>it(c,'mercury')<1&&it(c,'coins')<8&&atWar(c)}],
 silverYard:[{recipe:'mixSilver',want:c=>it(c,'silver')<12}],
 printShop:[{recipe:'holdDebate',want:c=>strifeOf(modern(c).split)>.3},{recipe:'printTeaching',want:c=>modern(c).split>.6&&modern(c).split<.95},{recipe:'burnBooks',want:c=>modern(c).split>.1&&modern(c).split<.25&&it(c,'book')>=6&&!serviceOn(c.g,c.team,'holdDebate')},{recipe:'printBooks',want:c=>it(c,'book')<16},{recipe:'pulpPaper',want:c=>it(c,'paper')<6&&it(c,'cloth')>=10}],
 countingHouse:[{recipe:'borrowCoins',want:c=>armyPay(c.g,c.team)>it(c,'coins')&&!debtsOf(c.g,c.team).length},{recipe:'lendCoins',want:c=>it(c,'coins')>=140&&c.team!==0}],
 lazaret:[{recipe:'holdShips',want:strangers}],
 cottonGround:[{recipe:'growCotton',want:c=>it(c,'cotton')<24&&(c.g.tribe(c.team).survival?.waterLiters??0)>=60+c.pop*4}],
};
