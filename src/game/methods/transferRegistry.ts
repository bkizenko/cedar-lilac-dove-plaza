import type {Game} from '../sim';
import type {MethodTransferContext} from './state';
/** Leaf module (no runtime imports): the method transfer-modifier registry. languages/index.ts registers on load; keeping the Map here means that call never depends on a module in an import cycle. */
export const transferModifiers=new Map<string,(g:Game,ctx:MethodTransferContext)=>number>();
export function registerMethodTransferModifier(id:string,fn:(g:Game,ctx:MethodTransferContext)=>number){transferModifiers.set(id,fn);}
export function unregisterMethodTransferModifier(id:string){transferModifiers.delete(id);}
