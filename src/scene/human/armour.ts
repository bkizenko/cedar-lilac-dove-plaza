/** ARMOUR, HELMETS AND JEWELLERY (people v3), worn over the same body. Pure data, no three.js. */
import {J,type V3} from './skeleton';
import {PAT,SLOT,Surface,lerp,smooth,type Pat,type Q,type Slot,type W} from './mesh';
import {armRing,headPoint,legRing,shell,shoulderW,torsoAt,torsoRing} from './body';
import {gown,sleeves} from './clothes';

const HW:W=[J.head,1],M=SLOT.metal;
export type ArmourId='quilted'|'felt'|'hide'|'wicker'|'bark'|'linen'|'scale'|'lamellar'|'mail'|'plate'|'vest'|'shell';
const AP:Record<ArmourId,[Slot,Pat]>={shell:[M,PAT.metal],vest:[SLOT.leather,PAT.quilt],quilted:[SLOT.under,PAT.quilt],felt:[SLOT.cloth2,PAT.wool],hide:[SLOT.leather,PAT.hide],wicker:[SLOT.wood,PAT.wicker],bark:[SLOT.leather,PAT.quilt],linen:[SLOT.under,PAT.quilt],scale:[M,PAT.scale],lamellar:[M,PAT.scale],mail:[M,PAT.mail],plate:[M,PAT.metal]};
export function armour(s:Surface,id:ArmourId){
 const [slot,pat]=AP[id],skirted=id==='mail'||id==='scale'||id==='quilted'||id==='linen'||id==='lamellar';
 if(skirted){gown(s,{hem:id==='mail'?.7:.74,flare:.05,off:.032,slot,pat,folds:.12,belted:.6,neck:'wide'});if(id!=='linen')sleeves(s,{end:id==='mail'?1.16:1.27,off:.028,slot,pat,wide:.01});}
 else{const ys:readonly (readonly [number,Q])[]=[[.98,3],[1.05,1],[1.13,2],[1.24,1],[1.33,3],[1.4,1],[1.445,3]];s.loft(ys.map(([y,q])=>torsoRing(y,(id==='plate'?.03:.034)+(y<1.02?.012:0),{q,w:shoulderW(y)})),{n:s.n([22,14,9,6]),slot,pat});
  if(s.q<3)for(const sd of [1,-1])s.loft([1.42,1.36,1.28].map((y,i)=>armRing(sd as 1|-1,y,.03+.012*i,{c:[sd*(.186+.012*i),y,-.02]})),{n:s.n([12,8,6,4]),slot,pat,capA:true});
  if(id==='vest'&&s.q<3)for(const x of [-.09,0,.09])s.box([x,1.13,.155],[.036,.05,.022],[J.chest,1],{slot:SLOT.leather,shade:.75});
  if(id==='shell'){/* hard plates over the whole body, a lit seam down the chest and a pack on the back */
   if(s.q<3){for(const sd of [1,-1] as const){s.ball([sd*.225,1.4,-.012],[.082,.07,.088],[J.chest,1],{n:s.n([12,8,6,4]),slot:M,pat:PAT.metal});s.loft([1.24,1.16,1.08].map((y,i)=>armRing(sd,y,.026-.004*i)),{n:s.n([12,8,6,4]),slot:M,pat:PAT.metal,capA:true});s.loft([[.86,.03],[.74,.034],[.6,.022]].map(([y,o])=>legRing(sd,y,o)),{n:s.n([12,8,6,4]),slot:M,pat:PAT.metal});s.loft([[.44,.034],[.3,.03],[.14,.022]].map(([y,o])=>legRing(sd,y,o)),{n:s.n([12,8,6,4]),slot:M,pat:PAT.metal});}
    s.box([0,1.3,.172],[.13,.13,.03],[J.chest,1],{slot:M,pat:PAT.metal});s.box([0,1.3,.19],[.03,.09,.008],[J.chest,1],{slot:SLOT.accent,shade:1.5});s.box([0,1.3,-.2],[.2,.24,.09],[J.chest,1],{slot:M,pat:PAT.metal,shade:.8});}
  }
  if(id==='plate'){gown(s,{hem:.74,flare:.06,off:.03,slot:M,pat:PAT.scale,folds:.1,to:1.03});if(s.q<3)for(const sd of [1,-1] as const)s.loft([[.42,.012],[.3,.016],[.14,.012]].map(([y,o])=>legRing(sd,y,o)),{n:s.n([12,8,6,4]),slot:M,pat:PAT.metal});}}
 if(s.q<2)s.loft([torsoRing(1.045,.056),torsoRing(1.085,.056)],{n:20,slot:SLOT.leather,pat:PAT.hide});
}
export type HelmId='leather'|'rounded'|'conical'|'kettle'|'crested'|'nasal'|'plumed'|'horsehair'|'great'|'field'|'visor';
export function helmet(s:Surface,id:HelmId){
 const slot=id==='leather'?SLOT.leather:M,pat=id==='leather'?PAT.hide:PAT.metal,ab=(a:number)=>Math.abs(a)>Math.PI?Math.PI*2-Math.abs(a):Math.abs(a),crest=id==='crested'||id==='horsehair';
 if(id==='great'){s.loft([[1.5,.1],[1.6,.107],[1.7,.106],[1.78,.092],[1.8,.05]].map(([y,r])=>({c:[0,y,-.012] as V3,x:r,f:r*1.2,b:r*1.15,w:HW})),{n:s.n([20,13,9,6]),slot,pat,capB:true});if(s.q<2){s.box([0,1.645,.113],[.15,.012,.02],HW,{slot:SLOT.hair,shade:.2});s.box([0,1.52,.115],[.016,.25,.018],HW,{slot:SLOT.accent,pat:PAT.metal});}return;}
 if(id==='visor'){s.loft([[1.49,.082],[1.55,.1],[1.63,.112],[1.71,.106],[1.77,.074],[1.795,.03]].map(([y,r])=>({c:[0,y,-.012] as V3,x:r,f:r*1.16,b:r*1.18,w:HW})),{n:s.n([20,13,9,6]),slot,pat,capB:true});if(s.q<3){s.loft([[1.6,.118],[1.645,.122],[1.685,.117]].map(([y,r])=>({c:[0,y,.012] as V3,x:r*.94,f:r*1.14,b:r*.2,w:HW})),{n:s.n([18,12,8,6]),slot:SLOT.accent,pat:PAT.metal,shade:1.2} as never);}return;}
 if(id==='field'){shell(s,{line:a=>ab(a)<.7?1.68:lerp(1.68,1.585,smooth(.7,1.25,ab(a))),thick:(_a,t)=>.03+.006*t,slot,pat});return;}
 shell(s,{line:a=>crest?(ab(a)<.55?1.695:lerp(1.695,1.555,smooth(.55,.95,ab(a)))):ab(a)<1.9?1.685:lerp(1.685,1.62,smooth(1.9,2.6,ab(a))),thick:(_a,t)=>.017+.004*t,slot,pat});
 if(id==='conical'||id==='nasal'||id==='plumed')s.loft([[1.735,.07],[1.775,.048],[1.82,.022],[1.85,.006]].map(([y,r])=>({c:[0,y,-.014] as V3,x:r,f:r*1.15,b:r*1.2,w:HW})),{n:s.n([16,10,7,5]),slot,pat,capB:true});
 if(s.q<3)s.loft([1.683,1.7].map(y=>{const r=headPoint(Math.PI/2,y,.021)[0];return {c:[0,y,-.012] as V3,x:r,f:r*1.17,b:r*1.27,w:HW};}),{n:s.n([20,13,9,6]),slot:id==='leather'?SLOT.trim:SLOT.accent,pat:PAT.metal});
 if(id==='nasal'&&s.q<2)s.box([0,1.597,.114],[.018,.1,.007],HW,{slot,pat});
 if(id==='kettle')s.loft([[1.692,.098],[1.68,.165],[1.674,.168]].map(([y,r])=>({c:[0,y,-.012] as V3,x:r,f:r*1.12,b:r*1.12,w:HW})),{n:s.n([20,13,9,6]),slot,pat,both:true});
 if(crest){const n=s.n([12,8,5,4]),P=Array.from({length:n+1},(_,i)=>{const a=lerp(-.95,2.25,i/n);return [a,Math.cos(a),-Math.sin(a)] as const;});s.grid([0,1].map(j=>P.map(([a,c,z])=>({p:[0,1.648+c*(.125+j*(.075+.03*Math.sin(a+1))),z*(.125+j*.06)*1.05-.01] as V3,w:a>1.7?[J.head,.7,J.cape,.3] as W:HW,slot:SLOT.accent as Slot,pat:PAT.hair as Pat,shade:.85+.25*j,u:a*.1,v:j*.09}))),{both:true});}
 if(id==='plumed'&&s.q<3)s.tube([[0,1.84,-.014],[0,1.92,-.03],[0,1.96,-.08],[0,1.92,-.14]],[.008,.02,.026,.008],HW,{n:s.n([7,5,4,3]),slot:SLOT.accent,pat:PAT.feather});
}
/** Arrows on the back, the strap across the chest. */
export function quiver(s:Surface){
 const C:W=[J.chest,1];s.tube([[.1,1.05,-.17],[.02,1.24,-.185],[-.07,1.44,-.175]],[.036,.045,.05],C,{n:s.n([10,7,5,4]),slot:SLOT.leather,pat:PAT.hide});
 if(s.q<3)for(let i=0;i<[7,5,3,0][s.q];i++){const a=i*2.4,x=-.075+Math.sin(a)*.026,z=-.175+Math.cos(a)*.024;s.tube([[x+.01,1.42,z],[x-.03,1.53+.012*(i%3),z]],s.q<2?.0085:.012,C,{n:3,slot:SLOT.under,pat:PAT.feather});}
 if(s.q<3)s.tube([[-.06,1.4,-.145],[-.105,1.462,-.06],[-.095,1.455,.03],[-.02,1.33,.128],[.075,1.2,.128],[.15,1.12,.05],[.12,1.1,-.1]],.011,C,{n:4,slot:SLOT.leather,pat:PAT.hide,flat:.4});
}
export type JewelId='beads'|'collar'|'torc'|'earring'|'bangles'|'armlet'|'brooch'|'amulet'|'anklet'|'shells';
/** Small things: only drawn close by, but a broad collar and a torc also at a distance. */
export function jewel(s:Surface,id:JewelId){
 const q=s.q,C:W=[J.chest,1],neck=(y:number,r:number,slot:Slot,pat:Pat,t=.007,drop=0)=>{const n=s.n([20,12,8,5]);s.tube(Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2,c=Math.cos(a);return [Math.sin(a)*r,y-drop*Math.max(0,c)**2,(c>0?r*.95+drop*.25*c:r*.9)*c-.02] as V3;}),t,C,{n:q===0?5:3,slot,pat,caps:false});};
 if(id==='collar')s.loft([[1.475,.075,.062],[1.45,.125,.088],[1.41,.17,.118],[1.395,.178,.125]].map(([y,x,f],i)=>({c:[0,y,-.012] as V3,x,f,b:f*.98,w:C,slot:([M,SLOT.accent,M,SLOT.trim] as Slot[])[i]})),{n:s.n([22,14,9,6]),slot:M,pat:PAT.stripe});
 else if(id==='torc'){neck(1.468,.074,M,PAT.metal,.011);if(q<2)for(const sd of [1,-1])s.ball([sd*.02,1.462,.054],[.014,.014,.014],C,{n:7,slot:M,pat:PAT.metal});}
 else if(q>1)return void s.ball([0,1.4,.09],[.004,.004,.004],C,{n:3,m:2,slot:M});
 else if(id==='beads'||id==='shells'){neck(1.45,.09,id==='shells'?SLOT.under:SLOT.accent,PAT.plain,.009,.05);const n=q===0?15:8;for(let i=0;i<n;i++){const a=(i/(n-1)*2-1)*1.3,c=Math.cos(a);s.ball([Math.sin(a)*.1,1.45-.085*c*c,c*.115+.005],[.011,id==='shells'?.016:.011,.008],C,{n:5,m:3,slot:i%3?(id==='shells'?SLOT.under:SLOT.accent):SLOT.trim});}}
 else if(id==='amulet'){neck(1.455,.082,SLOT.leather,PAT.hide,.004,.09);s.ball([0,1.355,.128],[.018,.024,.007],C,{n:8,slot:M,pat:PAT.metal});}
 else if(id==='brooch'){s.ball([.085,1.39,torsoAt(1.39).f+.018],[.02,.02,.008],C,{n:9,slot:M,pat:PAT.metal});s.ball([.085,1.39,torsoAt(1.39).f+.026],[.008,.008,.006],C,{n:6,slot:SLOT.accent});}
 else if(id==='earring')for(const sd of [1,-1])s.ball([sd*.083,1.598,-.012],[.006,.014,.006],HW,{n:6,slot:M,pat:PAT.metal});
 else for(const sd of [1,-1] as const){const L=id==='anklet',ys=id==='bangles'?[.905,.92,.935]:[L?.12:1.27];for(const y of ys)s.loft([y-.005,y+.005].map(v=>L?legRing(sd,v,.006):armRing(sd,v,.006)),{n:q===0?12:8,slot:y===.92?SLOT.accent:M,pat:PAT.metal});}
}
