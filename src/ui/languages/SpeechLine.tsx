import type {LeaderSpeech} from '@/game/languages/speech';
import {wordPairs} from '@/game/languages/view';
import './languages.css';
/** The leader's line in their own tongue in large type, with the word-by-word subtitle under it:
 * dots for words the player cannot follow yet, a dotted underline for cognates recognised from their own speech. */
export function SpeechLine({speech,fallback}:{speech?:LeaderSpeech;fallback:string}){
 if(!speech)return <p>{fallback}</p>;
 const pairs=wordPairs(speech);
 return <div className="lg-speech" data-tier={speech.tier}>
  <p className="lg-native" lang="x-hearthwild" aria-hidden="true">{speech.native}</p>
  <ul className="lg-words" aria-label={`Subtitle: ${speech.subtitle.map(w=>w.text).join(' ')}`}>
   {pairs.map((w,i)=><li key={i} data-known={w.known} data-recognised={w.recognised} title={w.recognised?'Sounds like your own word':undefined}><small aria-hidden="true">{w.native}</small><span>{w.text}</span></li>)}
  </ul>
 </div>;
}
