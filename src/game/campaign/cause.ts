import type {GameState,Unit} from '../types';
/** Which war a man under orders fights in: the campaign's own number, also for the hosts of allies. */
export const causeOf=(s:GameState,host:number)=>s.alliedHosts?.find(h=>h.id===host)?.with??host;
/** Not of one people, but in one war on one side: they take heart from each other. */
export const comrades=(s:GameState,a:Pick<Unit,'team'|'host'>,b:Pick<Unit,'team'|'host'>)=>a.team!==b.team&&a.host!==undefined&&b.host!==undefined&&!!s.alliedHosts?.length&&causeOf(s,a.host)===causeOf(s,b.host);
