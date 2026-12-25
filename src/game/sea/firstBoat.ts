/** The poorest way onto the water: a raft of lashed logs. It wants no stone, and many a small people has none to spare. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {beginSectionalBuild,resumeSectionalBuild,sectionalBuildIssue} from '../ships/index';
/** Begin one, or go on with one half made. True while there is a raft in hand. */
export function lashRaft(g:Game,dock:Building,builder:Unit|undefined,team:number):boolean{
 const half=g.state.ships?.builds.find(b=>b.team===team);if(half){if(half.phase==='paused'&&builder)resumeSectionalBuild(g,half.id,[builder.id],team);return true;}
 return!!builder&&g.tribe(team).wood>=38&&!sectionalBuildIssue(g,dock.id,'logRaft',[builder.id],team)&&beginSectionalBuild(g,dock.id,'logRaft',[builder.id],team).accepted;
}
