import type {Engine} from '@/game/engine';
import type {Alert} from './glanceModel';

/** One horn command per explicit raid response, whether its position is known or not. */
export function alertAction(a:Alert,engine:Pick<Engine,'dispatch'|'focusMinimap'|'pushHud'>|null){
 if(!engine)return;
 if(a.kind==='raiders')void engine.dispatch({kind:'defense-horn',empire:true});
 locateAlert(a,engine);
}

/** A separate look action changes camera only. */
export function locateAlert(a:Alert,engine:Pick<Engine,'focusMinimap'|'pushHud'>|null){
 if(engine&&a.at){engine.focusMinimap(a.at.x,a.at.z);engine.pushHud();}
}
