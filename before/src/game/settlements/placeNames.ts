import type {Game} from '../sim';

type Hall={id:number;x:number;z:number};
/** Older villages gave every hall the same "People hearth" name. Disambiguate
 * the map, hall list and workshop destinations without renaming saved data. */
export function placeNames(g:Game,halls:readonly Hall[]){
 const names=new Map(g.state.communities?.filter(c=>c.team===0||c.team===undefined).map(c=>[c.hall,c.name]));
 const used=new Set<string>();
 const capital=g.state.settlements?.capital;
 const ordered=[...halls].sort((a,b)=>Number(b.id===capital)-Number(a.id===capital)||a.id-b.id);
 const home=ordered[0];
 if(!home)return names;
 for(const h of ordered){
  const saved=names.get(h.id);
  if(!saved||!used.has(saved)){if(saved)used.add(saved);continue;}
  const x=h.x-home.x,z=h.z-home.z;
  const direction=['East','Southeast','South','Southwest','West','Northwest','North','Northeast'][(Math.round(Math.atan2(z,x)*4/Math.PI)+8)%8];
  const label=direction+' · '+Math.round(Math.hypot(x,z))+' m';
  let shown=label,i=1;
  while(used.has(shown))shown=label+' ('+(++i)+')';
  names.set(h.id,shown);used.add(shown);
 }
 return names;
}
