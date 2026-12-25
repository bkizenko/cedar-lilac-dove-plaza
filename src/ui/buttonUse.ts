/** Which buttons the owner really uses, to know what can be hidden (his wish, 24 December). Only labels, how often each was in sight and how often pressed.
 * It stays on this computer: in the browser, and as a file beside the releases when the game is served from this very machine. Nothing is sent anywhere else. */
type Use={seen:number;pressed:number;last?:string};
const KEY='hearthwild:button-use',BUTTON='button,[role=button],[role=tab],summary,a[href],input[type=checkbox],select';
/** The same button must keep one name although its numbers change. */
export const buttonName=(el:Element)=>{const place=el.closest('[aria-label]:not(button):not([role=button])')?.getAttribute('aria-label')??'',own=el.getAttribute('aria-label')||el.getAttribute('title')||el.textContent||el.tagName;return(place?place+' > ':'')+own.replace(/\d+([.,:]\d+)*/g,'#').replace(/\s+/g,' ').trim().slice(0,70);};
export function watchButtons(){
 let use:Record<string,Use>={},changed=false;try{use=JSON.parse(localStorage.getItem(KEY)??'{}')||{};}catch{/* starts anew */}
 const of=(name:string)=>use[name]??={seen:0,pressed:0};
 const press=(e:Event)=>{const el=(e.target as Element|null)?.closest?.(BUTTON);if(!el)return;const u=of(buttonName(el));u.pressed++;u.last=new Date().toISOString().slice(0,16);changed=true;};
 const key=(e:KeyboardEvent)=>{if(e.repeat||(e.target as Element|null)?.closest?.('input,textarea'))return;of('key '+e.key).pressed++;changed=true;};
 const look=()=>{if(document.hidden)return;const names=new Set<string>();for(const el of document.querySelectorAll(BUTTON)){const r=el.getBoundingClientRect();if(r.width&&r.height&&r.bottom>0&&r.top<innerHeight)names.add(buttonName(el));}for(const n of names)of(n).seen++;if(names.size)changed=true;};
 const keep=()=>{if(!changed)return;changed=false;const text=JSON.stringify(use);try{localStorage.setItem(KEY,text);}catch{/* a village needs the room more */}
  if((location.hostname==='127.0.0.1'||location.hostname==='localhost')&&location.port==='8126')void fetch('/__hearthwild_buttons',{method:'POST',body:text}).catch(()=>{/* only the file is missed */});};
 document.addEventListener('click',press,true);document.addEventListener('keydown',key,true);const a=setInterval(look,20000),b=setInterval(keep,60000);
 return()=>{document.removeEventListener('click',press,true);document.removeEventListener('keydown',key,true);clearInterval(a);clearInterval(b);keep();};
}
