import {Fragment,useState,type ReactNode} from 'react';
import {Ellipsis} from 'lucide-react';
import {IconBtn} from './hearth/kit';
import {quietSplit,type Place,type QuietItem} from './quietHud';
/** A row of buttons of which some may stand behind a "…" (quietHud.ts). With nothing stepped back it is the plain row. */
export function QuietRow({place,items,small}:{place:Place;items:readonly QuietItem<ReactNode>[];small?:boolean}){
 const [open,setOpen]=useState(false),{shown,back}=quietSplit(place,items);
 return <>{(open?items:shown).map(i=><Fragment key={i.id}>{i.item}</Fragment>)}
  {back.length>0&&<IconBtn small={small} label={open?'Fewer':'More'} tip={open?undefined:back.length===1?'One more':`${back.length} more`} active={open} className="hw-quiet-more" onClick={()=>setOpen(v=>!v)}><Ellipsis size={small?20:24}/></IconBtn>}</>;
}
