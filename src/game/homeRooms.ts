/** HOW PEOPLE LIVED, AGE BY AGE. Each age has its own house: other walls, another fire, other things about it. What stands in them follows furnished houses in museums and what was dug up:
 *  round houses with a ring of posts, a clay oven and a loom hung with weights; the painted room with its couch, brazier and house shrine; the open hall with a hearth in the middle of the floor, a trestle table and a hanging behind it,
 *  and a bed with curtains in the chamber; the black range, the dresser and the scrubbed table; the wireless and the tiled grate; the fitted kitchen. Places only; drawn in scene/homeArt.ts and scene/roomShell.ts.
 *  x to the right, z to the front, the door in the middle of the front. A thing's own front is +z: r 1 turns it to the right (it stands at the left wall), r 3 to the left, r 0 stands at the back. */
import type {Thing} from './roomPlan';
export type HomeThing='hearthstone'|'longhearth'|'claydome'|'quern'|'warploom'|'post'|'stool'|'firewood'|'furbed'|'platform'|'sidebench'|'tripodpot'|'knapping'|'dryline'|'hangs'|'spears'|'potstand'|'shieldwall'|'bucket'|'couch'|'tripodtable'|'brazier'|'shrine'|'lampstand'|'amphorae'|'cookcounter'|'strongbox'|'basin'|'wall'|
 'brickhearth'|'trestle'|'painted'|'aumbry'|'settle'|'spinwheel'|'ladder'|'curtainbed'|'cradle'|'truckle'|'inglenook'|'gateleg'|'chair'|'dresser'|'sconce'|'washstand'|'range'|'kitchentable'|'windsor'|'ragrug'|'sewing'|'airer'|'wallclock'|'scuttle'|'ironbed'|'wardrobe'|'picture'|
 'tilefire'|'wireless'|'armchair'|'rug'|'standardlamp'|'sideboard'|'gramophone'|'cooker'|'sink'|'woodbed'|'kitchenrun'|'fridge'|'formica'|'settee'|'coffeetable'|'telly'|'sunclock'|'island'|'cornersofa'|'bigscreen'|'bookwall'|'workdesk'|'bigbed'|'pottedtree'|'pendant'|'growwall'|'galley'|'roundtable'|'niche'|'starwindow'|'suits'|'waterunit';
export const HOME_SIZE:Record<HomeThing,[number,number]>={hearthstone:[1.3,1.3],longhearth:[2.3,.95],claydome:[1.15,1.15],quern:[.7,.5],warploom:[1.6,.5],post:[.22,.22],stool:[.4,.4],firewood:[1.2,.5],furbed:[1.1,2],platform:[1.35,2.2],sidebench:[1.2,5],tripodpot:[.8,.8],knapping:[.8,.7],dryline:[0,0],hangs:[0,0],spears:[.7,.3],potstand:[1.3,.42],shieldwall:[0,0],bucket:[.42,.42],
 couch:[.95,2.1],tripodtable:[.62,.62],brazier:[.62,.62],shrine:[.8,.34],lampstand:[.3,.3],amphorae:[1.4,.5],cookcounter:[1.7,.75],strongbox:[.95,.6],basin:[.55,.55],wall:[1,.16],brickhearth:[1.5,1.2],trestle:[2.4,.85],painted:[0,0],aumbry:[1.15,.5],settle:[1.5,.55],spinwheel:[.95,.5],ladder:[.6,.5],curtainbed:[1.55,2.15],cradle:[.55,.9],truckle:[.85,1.75],
 inglenook:[2.5,.95],gateleg:[1.35,1.1],chair:[.45,.45],dresser:[1.55,.48],sconce:[0,0],washstand:[.75,.45],range:[2.1,.8],kitchentable:[1.7,.95],windsor:[.62,.6],ragrug:[0,0],sewing:[.85,.5],airer:[0,0],wallclock:[0,0],scuttle:[.35,.35],ironbed:[1,2],wardrobe:[1.15,.58],picture:[0,0],tilefire:[1.6,.5],wireless:[.7,.42],armchair:[.85,.85],rug:[0,0],standardlamp:[.36,.36],
 sideboard:[1.55,.5],gramophone:[.6,.55],cooker:[.62,.6],sink:[1,.55],woodbed:[1,2],kitchenrun:[3,.62],fridge:[.68,.66],formica:[1.25,.85],settee:[1.95,.85],coffeetable:[1.05,.5],telly:[.8,.5],sunclock:[0,0],island:[1.9,.85],cornersofa:[2.5,1.9],bigscreen:[1.9,.4],bookwall:[1.9,.34],workdesk:[1.3,.65],bigbed:[1.7,2.1],pottedtree:[.45,.45],pendant:[0,0],growwall:[2.4,.45],galley:[2.6,.6],roundtable:[1.3,1.3],niche:[2.05,1.05],starwindow:[0,0],suits:[1.3,.5],waterunit:[.6,.55]};
/** An opening in a wall: s 1 right, -1 left, 0 back. */
export type WindowAt={s:-1|0|1;at:number;y:number;w:number;h:number};
export type HomePlan={w:number;d:number;h:number;/** how high the roof rises over the walls; 0 a flat ceiling */rise:number;windows:WindowAt[];things:Thing[];/** where people sleep, and how high */beds:Thing[];bedY:number;/** the player's church */orthodox?:true;/** the wall of the inner chamber, and where its door is */inner?:{z:number;door:number}};
/** The round house of the first ages. */
export function roundHome(age:number):HomePlan{
 const w=7.4,X=w/2,T:Thing[]=[],beds:Thing[]=[],put=(k:Thing['k'],a:number,r:number,o:Partial<Thing>={})=>{T.push({k,x:Math.sin(a)*r,z:Math.cos(a)*r,...o});},bed=(k:Thing['k'],a:number,r:number)=>{const side=Math.abs(Math.sin(a))>.7;const t:Thing={k,x:Math.sin(a)*r,z:Math.cos(a)*r,r:side?0:1};T.push(t);beds.push({...t,k:'bed'});};
 if(age<1){ // skins over poles: a ring of stones, beds of brush and fur, a place to knap flint
  T.push({k:'hearthstone',x:0,z:0});for(const a of [1.75,2.65,3.62,4.5])bed('furbed',a,X-1.2);put('knapping',.95,X-1.25);put('spears',5.15,X-.62,{r:1});put('dryline',Math.PI,1.55);put('stool',2.1,1.45);put('basket',5.55,X-.85);put('hangs',0,0);
  return{w,d:w,h:1.35,rise:2.5,windows:[],things:T,beds,bedY:.2};}
 T.push({k:'hearthstone',x:0,z:-.1,n:1});for(const a of [2.55,3.72,4.72])bed('platform',a,X-1);put('claydome',5.55,X-.95,{r:2});put('warploom',1.32,X-.75,{r:3});put('potstand',1.95,X-.62,{r:3});put('quern',.72,X-1.05);put('bucket',.42,X-1);
 for(let i=0;i<8;i++)put('post',(i+.5)/8*Math.PI*2,X-2.02);put('stool',1.6,1.15);put('stool',4.3,1.2);put('hangs',0,0);put('shieldwall',Math.PI,X-.12);
 return{w,d:w,h:1.55,rise:2.9,windows:[],things:T,beds,bedY:.45};
}
export function houseHome(age:number):HomePlan{
 const w=7.6,d=9.2,X=w/2,Z=d/2,T:Thing[]=[],beds:Thing[]=[],W:WindowAt[]=[],put=(k:Thing['k'],x:number,z:number,o:Partial<Thing>={})=>{T.push({k,x,z,...o});},bed=(k:Thing['k'],x:number,z:number,r=0)=>{T.push({k,x,z,r});beds.push({k:'bed',x,z,r});},win=(s:-1|0|1,at:number,y:number,ww:number,h:number)=>{W.push({s,at,y,w:ww,h});};
 const chamber=(z:number,door:number,dw=1.05)=>{const a=door-dw/2+X,b=X-door-dw/2;T.push({k:'wall',x:-X+a/2,z,w:a,d:.16},{k:'wall',x:X-b/2,z,w:b,d:.16});return{z,door};};
 if(age<=2){ // the long house: one fire down the middle, broad benches to sit and sleep on
  put('longhearth',0,-.3,{r:1});for(const s of [-1,1]){put('sidebench',s*(X-.72),-1.5,{r:s<0?1:3,w:5,d:1.2});for(const z of [-3.2,-.6,2])put('post',s*1.95,z);for(const z of [-3,-.9])beds.push({k:'bed',x:s*(X-.72),z,r:0});}
  put('warploom',-1.45,-Z+.6);put('chest',1.5,-Z+.55);put('shieldwall',0,-Z+.12);put('claydome',-X+.85,2.6,{r:1});put('firewood',X-.65,3.4,{r:3});put('quern',X-1.05,2.15);put('bucket',-X+.6,3.7);put('stool',-.45,1.75);put('stool',.5,1.85);put('hangs',0,0);win(-1,-1.2,1.35,.55,.4);win(1,-1.2,1.35,.55,.4);
  return{w,d,h:2.05,rise:3,windows:W,things:T,beds,bedY:.52};}
 if(age===3){ // painted walls, a floor of small stones, few and good things
  bed('couch',-X+.62,-1.35);bed('couch',.55,-Z+.62,1);put('tripodtable',-1.75,-1.5);put('brazier',.35,-.5);put('shrine',X-.2,-1.9,{r:3});put('lampstand',-X+.35,-3.35);put('lampstand',X-.45,-3.7);put('cookcounter',X-.45,2.55,{r:3});put('amphorae',-X+.4,2.9,{r:1});put('basin',-X+.6,1.25);put('strongbox',X-.5,.2,{r:3});put('stool',-1.2,-.35);put('rug',-1.3,-1.45);win(-1,.4,2.05,.8,.62);win(1,-.7,2.05,.8,.62);win(0,-2,2.05,.8,.62);
  return{w,d,h:3.15,rise:0,windows:W,things:T,beds,bedY:.62};}
 const inner=chamber(-1.45,2.15);
 if(age===4){ // the open hall: the hearth on the floor, smoke among the rafters
  put('brickhearth',0,1.35);put('trestle',-1.05,-.72);put('painted',-1.05,-1.34);put('bench',-1.05,-.02);put('aumbry',-X+.4,.95,{r:1});put('settle',X-.55,1.15,{r:3});put('spinwheel',X-.85,3.1,{r:2});put('barrel',-X+.5,3.75);put('bucket',-X+1.1,3.85);put('firewood',-X+.4,2.5,{r:1});put('stool',.95,2.2);put('hangs',0,1.2,{n:2});put('ladder',X-.45,-.8,{r:3});
  bed('curtainbed',-X+.95,-3.2);bed('truckle',.35,-3.45);put('chest',X-.65,-Z+.5);put('cradle',-1.05,-2.15,{r:1});win(-1,1.0+1.1,1.35,.9,1.15);win(1,2.2,1.35,.9,1.15);win(0,1.3,1.4,.7,.6);
  return{w,d,h:2.75,rise:2.6,windows:W,things:T,beds,bedY:.55,inner};}
 if(age===5){ // the great fire has moved into the wall and has a chimney
  put('inglenook',-X+.5,1.55,{r:1});put('gateleg',.75,1.35);put('chair',.75,.42);put('chair',.75,2.3,{r:2});put('chair',1.75,1.35,{r:3});put('dresser',X-.32,1.2,{r:3});put('settle',-1.35,-.95);put('chest',X-.6,3.65,{r:3});put('spinwheel',-X+.8,3.8,{r:1});put('sconce',X-.06,2.6,{r:3});put('sconce',-.9,-1.36);put('picture',.55,-1.36,{n:1});put('rug',.75,1.35);
  bed('curtainbed',-X+.95,-3.2);bed('truckle',.4,-3.45);put('washstand',X-.5,-Z+.4);put('chest',1.75,-2.1,{r:3});win(1,-.45,1.1,.95,1.3);win(1,3.1,1.1,.95,1.3);win(0,1.6,1.15,.85,1.1);win(-1,3.45,1.1,.7,1.3);
  return{w,d,h:2.75,rise:0,windows:W,things:T,beds,bedY:.6,inner};}
 if(age===6){ // the black range, the dresser, the scrubbed table
  put('range',-X+.42,1.5,{r:1});put('kitchentable',.75,1.55);put('chair',.45,.75);put('chair',1.05,2.4,{r:2});put('chair',1.95,1.55,{r:3});put('windsor',-1.75,.15,{r:1});put('dresser',X-.3,1.45,{r:3,n:1});put('ragrug',-1.7,1.5);put('sewing',X-.55,3.35,{r:3});put('airer',-1.1,2.4);put('wallclock',-.8,-1.36);put('scuttle',-X+.45,2.85);put('picture',.35,-1.36,{n:2});put('sink',-X+.35,3.85,{r:1});
  bed('ironbed',-X+.75,-3.35);bed('ironbed',-1.25,-3.35);put('washstand',.35,-Z+.35);put('wardrobe',X-.4,-3.5,{r:3});put('ragrug',-2,-2.15);win(1,-.5,.95,.95,1.5);win(1,3.3,.95,.95,1.5);win(0,.4,1.05,.9,1.35);win(-1,3.55,1.15,.8,1.2);
  return{w,d,h:2.8,rise:0,windows:W,things:T,beds,bedY:.66,inner};}
 if(age===7){ // a wire from the street: the lamp, the wireless
  put('tilefire',-X+.28,1.3,{r:1});put('armchair',-1.45,.15,{r:0});put('armchair',-1.45,2.6,{r:2});put('rug',-1.75,1.35,{n:1});put('wireless',-X+.35,-.55,{r:1});put('standardlamp',-X+.4,2.6);put('sideboard',.0,-1.1);put('gramophone',-X+.45,3.7,{r:1});put('formica',1.75,.85,{n:7});put('chair',1.75,.05);put('chair',1.75,1.7,{r:2});put('cooker',X-.36,2.55,{r:3});put('sink',X-.32,3.6,{r:3});put('dresser',X-.3,-.35,{r:3,n:2});put('picture',.1,-1.36,{n:3});put('pendant',.3,1.3);
  bed('woodbed',-X+.75,-3.35);bed('woodbed',-1.25,-3.35);put('wardrobe',X-.4,-3.5,{r:3,n:1});put('washstand',.4,-Z+.35,{n:1});win(1,1.15,.95,1.05,1.45);win(1,3.6,1.15,.95,1.15);win(0,.45,1.05,1,1.3);win(-1,3.7,.95,.8,1.4);
  return{w,d,h:2.7,rise:0,windows:W,things:T,beds,bedY:.58,inner};}
 if(age===8){ // the fitted kitchen, the television
  put('kitchenrun',X-.33,2.1,{r:3});put('fridge',X-.36,.15,{r:3});put('formica',1.45,.75);put('chair',1.45,-.15,{n:1});put('chair',1.45,1.6,{r:2,n:1});put('telly',-X+.4,1.35,{r:1});put('settee',-1.0,1.35,{r:3});put('coffeetable',-2.1,1.35,{r:1});put('rug',-2,1.35,{n:2});put('standardlamp',-X+.4,3.0,{n:1});put('sunclock',.35,-1.36);put('sideboard',-1.6,-1.1,{n:1});put('pottedtree',-X+.45,3.95);put('pendant',1.45,.75,{n:1});
  bed('woodbed',-X+.75,-3.35);bed('woodbed',-.95,-3.35);put('wardrobe',X-.4,-3.5,{r:3,n:1});put('washstand',.75,-Z+.35,{n:1});win(-1,1.35,.85,2.3,1.4);win(1,2.3,1.2,1.5,.95);win(0,-1.4,1.0,1.6,1.15);
  return{w,d,h:2.6,rise:0,windows:W,things:T,beds,bedY:.55,inner};}
 if(age===9){
  put('kitchenrun',X-.33,2.2,{r:3,n:1});put('island',1.35,2.05,{r:1});put('stool',.55,1.55,{n:1});put('stool',.55,2.45,{n:1});put('cornersofa',-1.75,1.6,{r:1});put('bigscreen',-1.7,-1.12);put('coffeetable',-1.65,.55,{n:1});put('rug',-1.75,1.0,{n:3});put('bookwall',X-.22,-.35,{r:3});put('pottedtree',-X+.45,-.75);put('pottedtree',-X+.45,3.95);put('pendant',1.35,1.6,{n:2});put('pendant',1.35,2.5,{n:2});
  bed('bigbed',-1.6,-3.3);put('workdesk',1.35,-Z+.42);put('chair',1.35,-3.45,{r:2,n:2});put('wardrobe',X-.4,-2.4,{r:3,n:2});win(-1,1.6,.35,2.9,1.95);win(1,2.6,1.25,1.4,.85);win(0,1.5,.9,1.6,1.3);
  return{w,d,h:2.75,rise:0,windows:W,things:T,beds:[...beds,{k:'bed',x:-1.1,z:-3.3,r:0}],bedY:.55,inner};}
 // under other suns: nothing is wasted and everything grows
 put('growwall',-X+.3,1.6,{r:1});put('galley',X-.32,1.8,{r:3});put('roundtable',.2,1.55);for(const a of [.6,2.7,4.7])put('stool',.2+Math.sin(a)*1.05,1.55+Math.cos(a)*1.05,{n:2});put('starwindow',-.95,-1.36);put('waterunit',X-.4,.05,{r:3});put('suits',-X+.35,3.7,{r:1});put('sideboard',-1.0,-1.1,{n:2});put('pottedtree',-X+.45,-.6);
 bed('niche',-X+1.15,-3.95);bed('niche',.3,-3.95);put('wardrobe',X-.4,-3.1,{r:3,n:3});win(-1,-3,1.1,1.1,.8);win(1,1.8,1.35,1.5,.6);win(0,2.6,1.2,.9,.9);
 return{w,d,h:2.7,rise:0,windows:W,things:T,beds,bedY:.78,inner};
}
