import type {Game} from './sim';
import type {Unit} from './types';
import {ambientTemperature,localAirTemperature} from './survivalNeeds';
import {clothingSeasonAt} from './clothingNeed';
import {clothedPeople,WARM_KINDS} from './clothingDemand';
import {usableSet} from './wardrobeTarget';
import {equipClothing,swapClothing} from './production';
import {isDependent} from './settlement';
import {availableToPlanner} from './workCommitments';
import {atSupplyDrop} from './campAnchor';

/** Manual changes last through this weather. No journeys, paid work, posted guards,
 * job locks, player moves or gathering orders are interrupted for a wardrobe trip. */
export function dressForWeather(g:Game,send:(u:Unit)=>boolean,maxChanges:number,maxTrips:number,team=0){
 const ambient=ambientTemperature(g);
 const stock=g.tribe(team).items;
 let changes=0,trips=0,warmTrips=0,lightTrips=0;
 for(const u of clothedPeople(g,team)){
  const season=clothingSeasonAt(localAirTemperature(g,u.x,u.z,ambient));
  if(u.manualDressWeather===season)continue;
  if(u.manualDressWeather)delete u.manualDressWeather;
  if(u.garmentRepair||u.selected||u.boat||u.prisoner||u.militia||u.emergency||u.jobLock||u.stationOnArrival||u.carry)continue;
  const light=season==='hot';
  if(season==='mild'||usableSet(u.garment,light)||!u.garment&&team===0&&!g.state.keepWardrobe)continue;
  const swap=!!u.garment&&usableSet(u.spareGarment,light);
  const kind=light?'lightClothes':WARM_KINDS.find(k=>(stock?.[k]??0)>=1);
  if(!swap&&(!kind||(stock?.[kind]??0)<1||((u.garment?.condition??0)>0&&(u.spareGarment?.condition??0)>0)))continue;
  if(!availableToPlanner(u)||u.order==='gather'&&team===0&&!g.state.autoWorkEnabled)continue;
  if(atSupplyDrop(g,u,team)){
   if(changes<maxChanges&&(swap?swapClothing(g,u.id,team):!!kind&&equipClothing(g,u.id,kind,team)))changes++;
   continue;
  }
  if(trips>=maxTrips||isDependent(g,u)||u.order==='gather')continue;
  if(!swap&&kind&&(light?lightTrips:warmTrips)>=(stock?.[kind]??0))continue;
  if(send(u)){trips++;if(!swap){if(light)lightTrips++;else warmTrips++;}}
 }
 return changes+trips;
}
