/** What a band does when its people talk at a hall or come home. A leaf file, so that load order never matters. */
import type {Game} from '../sim';
import type {Unit} from '../types';
export const bandHooks:{errand?:(g:Game,u:Unit,dt:number)=>boolean;home?:(g:Game,gone:Unit[])=>void}={};
