/** Houses of the law and of money. Tables only: this file imports nothing at runtime. */
import {define} from '../../ages/define';
export const CIVIC_BUILDINGS={
 prison:define('Prison',{wood:40,stone:120,iron:4},620,5,34,'barracks','Village',1,'civic','Thieves and killers serve their time here instead of hanging. It must be fed and guarded.'),
 exchange:define('Exchange',{wood:90,stone:110},480,5,32,'market','Industry',1,'civic','People buy shares in ships and workshops. Good years feed on themselves, and then they break.'),
} as const;
