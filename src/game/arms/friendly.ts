import type {Game} from '../sim';
import type {Unit} from '../types';
import {ARCHERY_RULES} from '../archery';
import {armorCombatDamage} from '../armor';
import {BATTLE_RULES,moment} from '../strike';
import {fallWounded,strickenNotKilled} from '../battle';
import {markFatal} from '../losses';
import {downCue} from '../fightCues';
/** An arrow or a ball sent past one's own people met one of them. Nobody grows angry over it, but it hurts like any other. */
export function strikeFriend(g:Game,u:Unit,dmg:number){
 if(u.hp<=0||!(dmg>0))return;let hurt=armorCombatDamage(g,u,dmg*ARCHERY_RULES.friendHurt*BATTLE_RULES.arrowPace);const down=hurt>=u.hp&&strickenNotKilled(g,u);
 if(down)hurt=Math.max(0,u.hp-Math.max(1,u.maxHp*BATTLE_RULES.woundedHp));u.hp=Math.max(0,u.hp-hurt);moment(u).hurtAt=g.state.time;
 if(down)fallWounded(g,u);else if(u.hp<=0){markFatal(u,'combat');for(const o of g.state.units)if(o.target===u)o.target=null;}
 if(down||u.hp<=0)downCue(g,u,u.hp<=0);
}
