/** A leader of the running game as they really are: their own face, clothes, armour and hall, in the colours their people has earned. */
import type {Game} from '@/game/sim';
import {societyRelation} from '@/game/societyRelations';
import {wornArmor} from '@/game/armor';
import {skinOfTeam} from '@/game/skinState';
import {societyPaletteCached} from '@/game/palette/society';
import {earnedHex} from '@/game/palette/rules';
import {earnSkin,earnLook} from '@/scene/eraPalette';
import {presetSkin} from '@/scene/civSkin';
import {FINE_HEX,lookOfPeople,civForTeam} from '@/scene/peopleAdapter';
import {TEAM_STYLE} from '@/game/constants';
import {calendar} from '@/game/settlement';
import {SEASONS} from '@/scene/cultureGrammar';
import type {Dressed} from './leaderStage';
import {feelingOf,type Feeling} from './stance';
export function dressedOf(g:Game,team:number,id?:number):Dressed{
 const earned=societyPaletteCached(g,team),own=skinOfTeam(g.state,team),civ=civForTeam(g.state.seed,team),skin=earnSkin(own?.grammar?own:presetSkin(civ),earned),u=g.state.units.find(x=>x.id===id),a=u?wornArmor(g,u):undefined;
 return{skin,look:earnLook(lookOfPeople(own?.grammar?skin:null,civ),earned),era:g.tribe(team)?.age??0,id:id??1000+team,worldSeed:g.state.seed,season:SEASONS[calendar(g).phase]??'summer',teamColor:earnedHex((TEAM_STYLE[team]||TEAM_STYLE[0]).unit,'cloth',earned),
  gear:{garment:u?.garment?{item:u.garment.item,condition:u.garment.condition}:u?undefined:{item:'skinClothes',condition:.8},...(u?.fine?{fine:FINE_HEX[u.fine.cloth]}:{}),...(a?{armor:{kind:a.kind,condition:a.condition}}:{})}};
}
/** How they feel about you. Fear is plain sums: fighters of yours against fighters of theirs. */
export function feelingTowardsUs(g:Game,team:number,tongue=1):Feeling{
 const r=societyRelation(g,team,0);let ours=1,theirs=1;for(const u of g.state.units)if(u.hp>0&&!u.prisoner&&(u.militia||u.type!=='worker')){if(u.team===0)ours++;else if(u.team===team)theirs++;}
 return feelingOf({trust:r.trust,grievance:r.grievance,hostile:r.hostile||g.isFoe(0,team),fear:(ours/(ours+theirs)-.45)*1.8,tongue});
}
