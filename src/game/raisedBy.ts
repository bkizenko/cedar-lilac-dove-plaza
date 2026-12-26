import type {Building} from './types';
/** Whose hands put it up. A town that changes masters keeps its houses as they are: only the flag over it is new, and what is built from now on is in the new masters' way. */
export const raisedBy=(b:Pick<Building,'team'|'raisedBy'>):number=>b.raisedBy??b.team;
