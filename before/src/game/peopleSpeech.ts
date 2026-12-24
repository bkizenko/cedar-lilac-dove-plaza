/** peopleVersion 1, new games only: every society speaks the sound stock of its own people, and names itself from that people's phonology (peopleNaming.ts).
 * The player's chosen people is handled by applyPlayerStock (already run by the caller). Rival societies take their civ's stock; the nearest rival may already
 * have been given the player's stock by the neighbour rule, and then it names itself from the player's people as kin. Mutates state.languages and state.skins.phonology
 * only; deterministic, no randomness. */
import type {GameState} from './types';
import {applySocietyStocks,applyPlayerStock} from './languages/genome';
import {civSpeech} from './peoples';
import {setSocietyPhonologies} from './cultureNaming';
export function reconcilePeopleSpeech(state:GameState){
 const sk=state.skins,ls=state.languages;if(!sk?.phonology||!ls)return;
 const stockOf=(team:string)=>{const id=sk.phonology![team];return id?civSpeech(id)?.stock:undefined;};
 const stocks:Record<string,number>={},names:Record<string,string>={};
 for(const t of state.tribes){const s=stockOf(String(t.id));if(s!==undefined&&s>=0)stocks[String(t.id)]=s;names[String(t.id)]=t.name;}
 applySocietyStocks(ls.langs,ls.byTeam,stocks,names);
 // the player's stock again, now that the rivals have theirs: it re-runs the neighbour rule for the nearest rival (and covers a player with no chosen preset)
 if(stocks['0']!==undefined)applyPlayerStock(ls.langs,ls.byTeam,stocks['0'],names['0']??'society 0');
 const lang=(team:string)=>ls.langs.find(g=>g.id===ls.byTeam[team]);
 const playerStock=lang('0')?.stock,playerPeople=sk.phonology['0'];
 for(const team of Object.keys(sk.phonology)){
  if(team==='0')continue;const want=stockOf(team),have=lang(team)?.stock;
  if(want!==undefined&&have!==undefined&&have!==want&&have===playerStock&&playerPeople)sk.phonology[team]=playerPeople;
 }
 setSocietyPhonologies(state.seed,sk.phonology);
}
