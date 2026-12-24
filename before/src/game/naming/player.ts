/** What the player's people is called for a choice on the start screen. The screen and the new world read the same answer, so what you see is what you get. */
import {hash32} from '../rulerCore';
import {requestedSkin,type SkinRequest} from '../skinState';
import type {CivSkin} from '../../scene/civSkin';
import {calmSkin} from './colours';
import {tidyName} from './names';
import {rollName} from './toponyms';

export function playerPeopleName(req:SkinRequest|undefined):string|undefined{
 if(!req)return undefined;
 if(req.mode==='own')return tidyName(req.name);
 if(req.mode==='preset')return requestedSkin(0,req).name;
 if(req.mode==='random'&&req.roll!==undefined){const s=requestedSkin(0,req);return rollName(s.preset??s.grammar??'skoldar',hash32('player',req.roll));}
 return undefined; // no draw shown: the world names the people itself
}
/** The look a choice will have, or null while the world still has to draw it. */
export function playerSkin(req:SkinRequest):CivSkin|null{
 return req.mode==='remix'||req.mode==='random'&&req.roll===undefined?null:calmSkin(requestedSkin(0,req));
}
