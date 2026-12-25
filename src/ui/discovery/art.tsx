import type {ReactNode} from 'react';
import {Carved,portrait,type Relief} from '../hearth/carved';
import {bldIcon} from '../hearth/icons';
import type {Lead} from '@/game/methods/leads';
/** A picture for any good, from the carved set. First match wins. */
const GOODS:[RegExp,Relief][]=[[/^(wood|logs|pineKnots|oakGall)$/,'wood'],[/flint/i,'flint'],[/ore$|stone|marble|lime|sulphur|sand|alum|nitre|saltpetre/i,'stone'],[/clay|brick/i,'clay'],[/pot|jar|amphora|pottery|salt|brine|ink|oil|wine|dye|woad|murex|fuel/i,'jar'],[/charcoal|coal|coke|gunpowder/i,'fire'],[/copper|bronze|tin|lead|silver|gold|iron|steel|bloom|ingot|wire/i,'ingot'],[/coin/i,'copper'],
 [/engine|dynamo|motor|chip|telegraph|rotor/i,'gear'],[/cloth|coat|tunic|garment/i,'tunic'],[/wool|yarn/i,'wool'],[/hide|leather/i,'hide'],[/bone|antler/i,'bone'],[/cordage|rope|fibre|hemp/i,'rope'],[/meat/i,'meat'],[/fish/i,'fish'],[/grain|flour|straw|sheaves|bread/i,'grain'],[/book|paper|tablet|letter|account/i,'scroll'],[/spear|rifle|gun/i,'spear'],[/axe|pick|tool|blade|knife/i,'axe'],[/boat|hull/i,'boat']];
const SKILLS:Record<string,Relief>={farming:'sickle',herding:'goat',smithing:'ingot',building:'build',weaving:'wool',toolmaking:'tools',pottery:'pot',cooking:'fire',sailing:'boat',shipwright:'boat',trading:'basket',fighting:'spear',riding:'goat',tanning:'hide',woodcutting:'axe',mining:'stone'};
export function GoodArt({k,size}:{k:string;size:number}){return <Carved name={GOODS.find(([r])=>r.test(k))?.[1]??'basket'} size={size}/>;}
export function LeadArt({art,size}:{art:Lead['art'];size:number}):ReactNode{return art.kind==='building'?portrait(art.key,size)??bldIcon(art.key,size):art.kind==='good'?<GoodArt k={art.key} size={size}/>:<Carved name={SKILLS[art.key]??'tools'} size={size}/>;}
