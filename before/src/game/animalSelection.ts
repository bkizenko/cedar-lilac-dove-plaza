/** Selecting and ordering animals the way people are selected and ordered. Pure rules over a Game; the engine only supplies the projected box.
 *
 * - A drag box that holds animals selects them, wild or penned, whatever the species (a boar is selected like a goat).
 * - A box that holds your people selects the people (and the animals in it join the selection as a group); a box over animals alone
 *   is a hunt order when hunters are already selected (keeping them selected), and a selection otherwise.
 * - A plain click on a wild animal with hunters selected orders the hunt (a carcass: the butchery), for every species. With nobody
 *   selected it selects the animal. Shift-click adds to the selection. Right-click still orders the hunt as before. */
import type {Game} from './sim';
import type {Critter} from './types';
import {huntable} from './hunting';
/** Hunters = selected adults who can take game (workers and militia). */
export const selectedHunters=(g:Game)=>g.selectedUnits().filter(u=>u.type==='worker'||u.militia);
/** Wild animals alive and in sight, plus the village's own penned animals, from a candidate list. Dead and unseen animals are never selected. */
export function selectableAnimals(g:Game,animals:readonly Critter[]):Critter[]{
 const wild=new Set<Critter>(g.state.wildlife),pen=new Set<Critter>(g.state.livestock??[]);
 return animals.filter(c=>c.hp>0&&(wild.has(c)?g.visibleAt(c.x,c.z)&&huntable(g,c,0):pen.has(c)&&(c as {team?:number}).team===0));
}
/** Every selectable animal (wild and own penned) among a list, picked by a caller-supplied projection test (a drag box). */
export function animalsWhere(g:Game,inside:(c:Critter)=>boolean):Critter[]{
 return selectableAnimals(g,[...g.state.wildlife,...(g.state.livestock??[])]).filter(inside);
}
export type BoxIntent='people'|'hunt'|'select'|'none';
/** What a plain drag box means from what it holds. `peopleBoxed` counts own people inside. */
export function boxAnimalIntent(g:Game,box:{peopleBoxed:number;animals:readonly Critter[];loggingMode?:boolean}):BoxIntent{
 if(box.loggingMode)return 'people';
 if(box.peopleBoxed>0)return 'people';
 if(!box.animals.length)return 'none';
 const wild=box.animals.some(c=>g.state.wildlife.includes(c));
 return wild&&selectedHunters(g).length?'hunt':'select';
}
/** Put animals into the selection. Not additive: replaces everything else (like boxing people). The first wild animal is the one whose panel shows. */
export function selectAnimalGroup(g:Game,animals:readonly Critter[],additive=false){
 const list=selectableAnimals(g,animals);if(!list.length)return 0;
 if(!additive)g.clearSelect();
 const merged=[...new Set([...(additive?g.selectedCritters:[]),...list])];
 g.selectedCritters=merged;
 g.selectedCritter=(additive&&g.selectedCritter&&g.state.wildlife.includes(g.selectedCritter)?g.selectedCritter:null)??merged.find(c=>g.state.wildlife.includes(c))??null;
 return list.length;
}
/** Animals joining an existing people selection (mixed box): they are marked, the people's panel and orders stay. */
export function addAnimalsToSelection(g:Game,animals:readonly Critter[]){
 const list=selectableAnimals(g,animals);if(!list.length)return 0;
 g.selectedCritters=[...new Set([...g.selectedCritters,...list])];return list.length;
}
/** The animals still worth showing as selected: alive, and still in the world. */
export function liveSelectedAnimals(g:Game):Critter[]{
 const wild=new Set<Critter>(g.state.wildlife),pen=new Set<Critter>(g.state.livestock??[]);
 return g.selectedCritters.filter(c=>c.hp>0&&(wild.has(c)||pen.has(c)));
}
/** A plain left click on an animal. Hunters selected and not adding: order the hunt (butchery for a carcass); otherwise select it.
 *  Returns what happened so the engine knows whether to refresh the panel. */
export function clickAnimal(g:Game,animal:Critter,additive:boolean):'hunt'|'select'|'none'{
 if(!g.state.wildlife.includes(animal))return 'none';
 if(!additive&&selectedHunters(g).length&&huntable(g,animal,0)){g.issueGather(animal);return 'hunt';}
 g.selectCritter(animal,additive);return 'select';
}
