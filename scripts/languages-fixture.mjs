// Shared fixture for the L2 language tests (claude/DESIGN-languages-civs-settlements.md section 11). Worldgen-21 world, languages on.
import {Game} from '../src/game/sim.ts';
export function world(on=true){const g=new Game();g.reset(21,21,on?{languagesVersion:1}:{});g.enterIsland();return g;}
/** A clean meeting: the player's worker at (0,0) and a foreign leader of `team` at (2,0), nobody else; all at peace. */
export function meeting(g,team=1){
 g.state.units=[];g.state.diplomaticReports=[];g.state.diplomaticMessages=[];g.state.tradeIntel=undefined;
 for(const t of g.state.tribes)Object.assign(t,{hostile:false,ally:false,peaceOffer:undefined,peaceTerm:undefined});
 const player=g.spawnUnit('worker',0,0,0),speaker=g.spawnUnit('leader',2,0,team);
 for(const u of [player,speaker])Object.assign(u,{order:'hold',job:null,jobLock:false,carry:0,carryType:null});
 Object.assign(player,{x:0,z:0});Object.assign(speaker,{x:2,z:0});g.vision.fill(2);return {player,speaker};
}
/** Make `team`'s language an outland stranger to the player's (base 0, no cousins) and set familiarity so understood = v. */
export function setUnderstanding(g,team,v){
 const L=g.state.languages,own=L.langs.find(l=>l.id===L.byTeam['0']),id=L.byTeam[String(team)],x=L.langs.find(l=>l.id===id);
 x.stock=8;x.feats=own.feats.map(f=>(f+1)&3);L.known={};if(v>0)L.known[String(id)]=v;return id;
}
