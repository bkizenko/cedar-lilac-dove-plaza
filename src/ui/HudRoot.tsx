import type {Engine} from '@/game/engine';
import type {HudSnapshot} from '@/game/types';
import {Hud} from './Hud';
import {HudHearth} from './hearth/HudHearth';
import {FieldHud} from './hearth/FieldHud';
import {useUiTheme,isClassicFamily} from './uiTheme';
import {PlacementUndoChip} from './PlacementUndoChip';
import {NewcomerWelcome} from './NewcomerWelcome.tsx';
import {HearthIdleStory} from './HearthIdleStory';
import {FirstHarvestMoment} from './FirstHarvestMoment';
import {BuildFinishBeat} from './BuildFinishBeat.tsx';
import {TreatySting} from './TreatySting.tsx';
/** Picks the interface: Hearth (new, default) or the archived classic HUD (Hud.tsx). */
export function HudRoot({hud,engine}:{hud:HudSnapshot;engine:Engine|null}){
 const [theme]=useUiTheme();
 const classic=isClassicFamily(theme);
 if(engine?.game.fieldOnly)return <FieldHud hud={hud} engine={engine}/>;
 // The Hearth HUD docks the undo chip and the idle village line in its status slot (HudHearth); the archived HUD keeps them floating.
 return <>{classic?<Hud hud={hud} engine={engine}/>:<HudHearth hud={hud} engine={engine}/>}{classic&&<PlacementUndoChip engine={engine}/>}<NewcomerWelcome engine={engine}/>{classic&&!hud.founding&&<HearthIdleStory engine={engine} season={hud.season}/>}<FirstHarvestMoment engine={engine} classic={classic}/><BuildFinishBeat engine={engine}/><TreatySting engine={engine}/></>;
}
