import './pen.css';
import type {Game} from '../game/sim';
import {canPenWild,herdRules,PENNABLE_WILD,penKind} from '../game/animalSpecies';
import {slaughterYield,STABLE_SHELTER_RADIUS} from '../game/penNutrition';
import {animalProcessingEnabled} from '../game/production';

const benefits={goat:'Milk after birth · Pack carrier',sheep:'Fleece for wool and warm clothes',horse:'Pack carrier · Draft work',camel:'Milk after birth · Heavy pack carrier',donkey:'Pack carrier · Draft work',cattle:'Milk after birth · Pack and draft work',ox:'Pack carrier · Draft work',boar:'Pig · Fast breeding'};
const names={goat:'Goat',sheep:'Sheep',horse:'Horse',camel:'Camel',donkey:'Donkey',cattle:'Cattle',ox:'Ox',boar:'Boar → Pig'};
export function herdGuideRows(g:Game,search=''){
 const query=search.trim().toLowerCase(),processing=animalProcessingEnabled(g,0);
 return PENNABLE_WILD.filter(s=>canPenWild(g,s)).map(s=>{
  const rules=herdRules(s),yieldOf=slaughterYield(penKind(s));
  const diet=s==='boar'?'Plant feed year-round':'Grass · Plant feed in winter or on bare ground';
  const need=(rules.places===1?'1 place':rules.places+' places')+(rules.places>1?' · Stable for training':'');
  const use=benefits[s];
  const products=yieldOf.meat+(processing?' raw meat · '+yieldOf.hides+(yieldOf.hides===1?' hide':' hides')+' · '+yieldOf.bones+' bones':' meat');
  return {s,name:names[s],diet,need,use,products};
 }).filter(r=>!query||('animals livestock herd pen husbandry water bedding feed harvest '+Object.values(r).join(' ')).toLowerCase().includes(query));
}
export function HerdGuide({game,search=''}:{game:Game;search?:string}){
 const rows=herdGuideRows(game,search);
 if(!rows.length)return null;
 return <details className="hw-herd-guide" key={search} open={search.trim()?true:undefined}>
  <summary>Animal guide · Food and yields</summary>
  <p>Fence a pen → catch animals → assign a keeper → water and feed → breed → harvest.</p>
  <p>Keep an adult male and female of one species. Leave room for their young. Keepers bring {game.state.survivalVersion===1?'water, ':''}plant food and straw. Thresh sheaves for bedding or shelter the herd with a stable within {STABLE_SHELTER_RADIUS} m.</p>
  <ul>{rows.map(r=><li key={r.s}><strong>{r.name}</strong> · {r.need}<p>{r.diet}</p><p>{r.use}</p><p>Slaughter · {r.products}</p></li>)}</ul>
  <p>Milk counts as ready food once delivered. {animalProcessingEnabled(game,0)&&'Cook raw meat at a hearth. '}Wash fleece at a clothing shelter.</p>
 </details>;
}
