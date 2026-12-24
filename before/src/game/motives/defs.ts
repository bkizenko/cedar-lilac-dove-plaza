/**
 * Motive definitions: the design's section 2.2 table as data. Pure, no game state.
 * A motive is "live" at LIVE_THRESHOLD or above (measure.ts scores it 0..1 with a cause line).
 * History source ids are those of section 15 of the design; [UNVERIFIED] rows are inspiration only.
 */
import type {MotiveId} from './index';

export const LIVE_THRESHOLD=.4;
export type MotiveDef={id:MotiveId;code:string;name:string;history:string;trigger:string;benefit:string;risk:string};
export const MOTIVE_DEFS:Readonly<Record<MotiveId,MotiveDef>>={
 metal:{id:'metal',code:'M1',name:'Metal and located goods',history:'Phoenician voyages for tin [S1]; bullion as a driver of later empires [S10]',
  trigger:'a known lode or metal node lies far from every store',benefit:'shorter carries, a claim over the deposit',risk:'a rich, far, self-sufficient hall is the classic breakaway'},
 port:{id:'port',code:'M2',name:'Port of call and chokepoint',history:'Phoenician trading posts [S1]; Genoese commercial colonies [S9]',
  trigger:'a route in use has a gap longer than a day\'s walk with no shelter',benefit:'routes reach further; traders call',risk:'small posts are easy to raid and to court away'},
 land:{id:'land',code:'M3',name:'Land hunger',history:'Thera too crowded, hence Cyrene [S3]; Gracchan colonies for the poor [S4]; Icelandic land claims [S7]',
  trigger:'residents crowd the housing and open land lies within reach',benefit:'growth resumes; crowding clears',risk:'a daughter founded from the landless has little kin tie'},
 exile:{id:'exile',code:'M4',name:'Exile and faction defeat',history:'Roman colonies removed the turbulent and discontented [S4]',
  trigger:'unrest at agitation or worse',benefit:'unrest at home drops at once',risk:'the new hall starts with a grievance and a leader with a claim'},
 famine:{id:'famine',code:'M5',name:'Famine and bad seasons',history:'a homeland with too little farmland [S1]',
  trigger:'food reserve short, bad years on the land',benefit:'halls in other provinces do not fail together',risk:'the party leaves hungry; the daughter is weak'},
 defence:{id:'defence',code:'M6',name:'Defence, buffers and the contested border',history:'Roman colonies as garrisons and "bulwarks of empire"; veteran colonies [S4]',
  trigger:'a rival claim lies close; a hostile neighbour can reach us unopposed; our frontier post is thinly held; open land touches a rival claim',
  benefit:'raids hit the buffer first; a held border stops the rival taking the ground; veterans find land',risk:'armed, organised and far from home: costly if it turns'},
 prestige:{id:'prestige',code:'M7',name:'Prestige, kin and dynastic ambition',history:'junior lines seeking seniority [S8]; young men seeking wealth to marry [S5]',
  trigger:'unseated adult kin of the ruling house; a ruler who hungers for renown',benefit:'a kin seat holds the hall; fewer succession disputes',risk:'a cadet line is a rival claim one generation later'},
 sacred:{id:'sacred',code:'M8',name:'Sacred site or mission',history:'oracle in the Cyrene story [UNVERIFIED]',
  trigger:'a wonder or ruin lies outside every claim',benefit:'prestige, visitors',risk:'little economic base; needs supply'},
 labour:{id:'labour',code:'M9',name:'Labour',history:'surplus manpower sent abroad [S6]; colonies to grow the citizen body [S4]',
  trigger:'work demand far above the hands; captives held',benefit:'more hands',risk:'forced residents count against allegiance and raise unrest'},
};
