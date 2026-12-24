import {Game} from '../../src/game/sim.ts';import {SEGS} from '../../src/game/constants.ts';
import {waterNavigation} from '../../src/game/waterNavigation.ts';import {scoutKnowledge} from '../../src/game/scouting.ts';import {initializeSurvival} from '../../src/game/survivalNeeds.ts';
import {endowSettlementSites} from './endowed-settlement-sites.mjs';import {endowStructureReports} from './endowed-structure-reports.mjs';
/** Two villages on opposite banks of a channel that crosses the whole world: no dry way between them. */
export function shape(g){const size=g.world.size;for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const p=z/SEGS*size-size/2;g.world.heights[z*(SEGS+1)+x]=Math.abs(p)<8?g.world.waterY-1:4;}
 g.world.rivers=[];g.world.features=[];g.rebuildWalk();for(const u of g.state.units)if(!u.boat)u.y=g.height(u.x,u.z);for(const b of g.state.buildings)b.y=g.height(b.x,b.z);
 const clock=g.clockState.bind(g);g.clockState=()=>({...clock(),period:'Day'});}
export function channel(){const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.autoWorkEnabled=false;g.state.rivalKnowledge=[];g.state.weather='clear';g.state.weatherT=1e4;g.state.raidT=1e4;g.state.conflict='quiet';g.seaT=1e9;g.calamityT=1e9;
 for(const k of ['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];
 for(const t of g.state.tribes)Object.assign(t,{food:900,foodLots:undefined,wood:0,stone:0,copper:0,iron:0,spears:0,bows:0,blades:0,aggro:0,hostile:false,ally:false,trust:.8,tension:0,thinkT:1e4,items:{}});
 for(const [team,z] of [[1,-24],[2,24]]){g.state.buildings.push(g.makeBld('townhall',0,z,team),g.makeBld('dock',0,team===1?-10:10,team));for(let i=0;i<7;i++){const u=g.spawnUnit('worker',10+i*2,z,team);u.order='hold';}}
 g.state.buildings.push(g.makeBld('townhall',-100,-40,0));g.spawnUnit('worker',-100,-32,0).order='hold';shape(g);
 const o=g.state.units.find(u=>u.team===1),was={x:o.x,z:o.z};Object.assign(o,{x:20,z:20});scoutKnowledge(g,o);Object.assign(o,was);endowSettlementSites(g,1,2);endowStructureReports(g,1,2);
 Object.assign(g.tribe(1),{wood:900,stone:0});Object.assign(g.tribe(2),{wood:0,stone:700});initializeSurvival(g);
 g.state.coastalTradeReviewAt=1e8;g.state.scoutTimer=1000;g.state.visitorTimer=900;(g.state.tradeNeeds??={version:1,teams:[],offers:[],cooldowns:[],receipts:[]});
 for(const t of [1,2])g.state.tradeNeeds.teams.push({team:t,nextReviewAt:1e8,proposed:0,accepted:0,declined:0,completed:0,failed:0,mix:{},categories:{},reasons:{}});
 waterNavigation(g,true);return g;}
