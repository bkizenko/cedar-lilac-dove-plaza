import fs from 'node:fs';
import {decodeGame} from '../src/game/persistence.ts';
import {launchFrontierRaid} from '../src/game/frontierRaids.ts';
const g=decodeGame(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
g.state.units=g.state.units.filter(u=>u.team!==3);delete g.state.raidCampaign;
g.state.paused=false;g.state.ended=null;g.state.speed=8;
console.log('launch',launchFrontierRaid(g));
const initial=g.state.units.filter(u=>u.frontierArrival);
console.log('initial',initial.length,initial[0]?.frontierArrival,initial[0]?.seaRaid);
for(let i=0;i<280;i++){
 g.step(.1);
 if(i%70===69){const raid=g.state.units.filter(u=>u.frontierArrival);console.log('step',i+1,'raid',raid.length, raid.slice(0,3).map(u=>[Math.round(u.x),Math.round(u.z),u.frontierArrival.phase,u.seaRaid?.phase,u.workReason,u.target?.type]));}
}
