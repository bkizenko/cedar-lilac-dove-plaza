/** Who may lead a war of its own: every rival society, and the player's people while they govern themselves. Imports nothing. */
type S={fullAutonomy?:true;autoWorkEnabled?:boolean;rivalInvasion?:{campaigns:{team:number;target:number;hallId:number;phase:string;armyIds:number[]}[]}};
const LIVE=['scouting','demand','declared','marching','siege'];
export const governsItself=(s:object,team:number)=>Number.isInteger(team)&&team!==3&&(team>0||team===0&&(s as S).fullAutonomy===true&&(s as S).autoWorkEnabled===true);
export const warUnderWay=(s:object,team:number)=>(s as S).rivalInvasion?.campaigns.find(c=>c.team===team&&LIVE.includes(c.phase));
/** The choices a commander makes in the field are left to rivals, and to the player's own host only while the council sent it. */
export const commandsInField=(s:object,team:number)=>team>0&&team!==3||team===0&&!!warUnderWay(s,0);
