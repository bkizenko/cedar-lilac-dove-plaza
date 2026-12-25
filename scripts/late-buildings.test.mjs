import test from 'node:test';import assert from 'node:assert/strict';
import {BUILDINGS} from '../src/game/constants.ts';
import {AGE_BUILDINGS} from '../src/game/ages/table.ts';
import {LATE_TYPES,lateVariant} from '../src/scene/build3d/late/index.ts';
import {LATE_CAPS} from '../src/scene/build3d/late/kit.ts';
import {LATE_LOOKS,LATE_STYLES} from '../src/scene/build3d/late/styles.ts';
import {PANE_KIND_IDS,paneCode,paneDecode,samplePane} from '../src/scene/build3d/panes.ts';
import {floatingParts,partBounds,partsAtLod,specBounds,specTriangles,structuralSignature} from '../src/scene/buildingParts.ts';
import {CIV_IDS} from '../src/scene/civStyles.ts';import {presetSkin} from '../src/scene/civSkin.ts';
import {groundPlanOf} from '../src/scene/groundPlan.ts';
const make=(type,civ,era,id=1,o={})=>lateVariant({type,era,id,worldSeed:7,skin:presetSkin(civ),footprint:{w:BUILDINGS[type].w,d:BUILDINGS[type].d},prosperity:[.1,.5,.9][id%3],...o});
const AGES=[4,5,6,7,10];
function* all(){for(const type of LATE_TYPES())for(const [ci,civ] of CIV_IDS.entries())for(const era of AGES)if(type==='house'||type==='hut'||(ci+era)%3===0)for(const id of type==='house'?[1,2,3,4,5]:[1+ci%3])yield {type,civ,era,id,spec:make(type,civ,era,id,type==='house'?{storeys:1+(id*3+era)%6}:{}).make()};}
const bad=[],note=(k,l,x='')=>{const e=bad.find(b=>b.k===k&&b.t===l.split(' ')[0]);if(e)e.n++;else bad.push({k,t:l.split(' ')[0],l,x,n:1});};
let checked=0;const sum=[0,0,0];
for(const {type,civ,era,id,spec} of all()){const l=`${type} ${civ} age ${era} #${id}`,b=specBounds(spec),{w,d}=spec.footprint;checked++;
 if(b.minX<-w/2-1e-6||b.maxX>w/2+1e-6||b.minZ<-d/2-1e-6||b.maxZ>d/2+1e-6)note('outside its plot',l);
 for(const p of spec.parts){const q=partBounds(p);if(q.minY<-1e-5)note('below ground',l,JSON.stringify([p.shape,p.mat,p.size,p.pos]));if(p.shape==='box'&&p.pos[1]<=.01&&p.size[1]<=.4&&p.size[0]*p.size[2]>=w*d*.8)note('slab as wide as the plot',l,String(p.size));if(![...p.size,...p.pos].every(Number.isFinite))note('not a number',l);}
 for(const t of [0,1,2]){const parts=partsAtLod(spec,t),f=floatingParts({...spec,parts});if(f.length)note('floats at level '+t,l,JSON.stringify(f.slice(0,3).map(i=>[parts[i].shape,parts[i].mat,parts[i].size.map(v=>+v.toFixed(2)),parts[i].pos.map(v=>+v.toFixed(2))])));}
 const n=[0,1,2].map(t=>specTriangles(spec,t));n.forEach((v,t)=>sum[t]+=v);if(n[0]>1700)note('too many triangles near',l,String(n));if(n[1]>LATE_CAPS.mid+40)note('too many at the middle level',l,String(n));if(n[2]>LATE_CAPS.far*2+10)note('too many far away',l,String(n));if(n[2]<20)note('nothing left far away',l,String(n));
 if(!spec.entry||Math.abs(spec.entry.x)>w/2||Math.abs(spec.entry.z)>d/2+1e-6)note('door outside the plot',l,JSON.stringify(spec.entry));
}
test('every later building of every people stands on its plot, touches the ground, floats nowhere and stays inside its cost at every distance',()=>{assert.ok(checked>1500,String(checked));const mean=sum.map(v=>Math.round(v/checked));assert.ok(mean[0]<650&&mean[1]<320&&mean[2]<125,'mean triangles '+mean);assert.deepEqual(bad.map(b=>`${b.k} (${b.n}): ${b.l} ${b.x}`),[]);});
test('every building of the later ages has a model of its own',()=>{const late=Object.entries(AGE_BUILDINGS).filter(([,b])=>b.age>=4).map(([t])=>t);assert.deepEqual(late.filter(t=>!LATE_TYPES().includes(t)),[]);
 const sig=new Map();for(const t of late){const s=structuralSignature(make(t,'aureline',10).make()).split('|').slice(1).join('|');assert.ok(!sig.has(s),t+' looks like '+sig.get(s));sig.set(s,t);}});
test('fourteen peoples, five looks: no two homes alike in build',()=>{for(const look of LATE_LOOKS){const seen=new Set(CIV_IDS.map(c=>JSON.stringify(LATE_STYLES[c][look])));assert.equal(seen.size,CIV_IDS.length,look);}
 for(const c of CIV_IDS){const s=new Set(AGES.map(e=>structuralSignature(make('house',c,e,2,{storeys:3}).make())));assert.equal(s.size,AGES.length,c+' ages differ');}});
test('a house that gets another floor is the same house: same door side, same width, same colours',()=>{for(const c of CIV_IDS)for(const e of AGES){if(e===10)continue;const a=make('house',c,e,3,{storeys:3}).make(),b=make('house',c,e,3,{storeys:4}).make();assert.deepEqual(a.materials,b.materials);assert.ok(Math.sign(a.entry.x)===Math.sign(b.entry.x)||Math.abs(a.entry.x)<.4,c+e);assert.ok(specBounds(b).maxY>specBounds(a).maxY+1.5,c+e+' taller');}});
test('the ground plan finds walls under every home and hall',()=>{for(const c of CIV_IDS)for(const t of ['house','townhall','warehouse','forge']){const g=groundPlanOf(make(t,c,5,2,{storeys:2}).make());assert.ok(g.polys.length+g.piers.length>0,t+' '+c);}});
test('a pane code survives the trip to the card and back, and every kind draws finite colours',()=>{for(const kind of PANE_KIND_IDS)for(const frame of ['white','bronze'])for(const [w,h,nx,ny] of [[4.2,2.35,3,1],[8.7,10,6,4],[.6,1,1,1]]){const code=paneCode({kind,nx,ny,frame},w,h,true);assert.ok(code>=1024&&code<2**24&&Math.fround(code)===code);const d=paneDecode(code);assert.equal(PANE_KIND_IDS[d.kind],kind);assert.ok(Math.abs(d.bw-w/nx)<=.06&&Math.abs(d.bh-h/ny)<=.11||h/ny>12.6);
  for(let i=0;i<40;i++){const s=samplePane(code,i*.37%nx,i*.61%ny,.3,[.5,.4,.3],.01);for(const v of [s.r,s.g,s.b,s.glow,s.gloss])assert.ok(Number.isFinite(v)&&v>=-1e-6&&v<=1.6,kind+' '+v);}}});
test('going up and knocked about: every type at every stage stays on its plot, hangs nowhere, shows no lamp, and grows',()=>{
 const wrong=[];let n=0;for(const [ti,type] of LATE_TYPES().entries())for(const civ of [CIV_IDS[ti%14],CIV_IDS[(ti+5)%14]]){const era=AGES[(ti+n++)%5];let last=0;const whole=make(type,civ,era,2,{storeys:2}).make();
  for(const o of [{progress:.08},{progress:.25},{progress:.4},{progress:.6},{progress:.8},{progress:.95},{condition:.5},{condition:.1}]){const v=make(type,civ,era,2,{storeys:2,...o}),spec=v.make(),l=`${type} ${civ} ${era} ${JSON.stringify(o)}`,b=specBounds(spec),{w,d}=spec.footprint;
   if(b.minX<-w/2-1e-6||b.maxX>w/2+1e-6||b.minZ<-d/2-1e-6||b.maxZ>d/2+1e-6||b.minY<-1e-5)wrong.push('off its plot '+l);
   for(const t of [0,1,2]){const parts=partsAtLod(spec,t);if(!parts.length)wrong.push('nothing at '+t+' '+l);if(floatingParts({...spec,parts}).length)wrong.push('floats at '+t+' '+l);}
   if(specTriangles(spec,0)>2300||specTriangles(spec,1)>720)wrong.push('dear '+l+' '+[0,1].map(t=>specTriangles(spec,t)));
   if(o.progress){assert.ok(spec.staged,l);for(const p of spec.parts)if(p.pane)for(let i=0;i<6;i++)if(samplePane(paneCode(p.pane,p.size[0],p.size[1]),i*.37%p.pane.nx,i*.31%p.pane.ny,.3,[.5,.4,.3],.01).glow>0){wrong.push('lamp '+l);break;}
    if(o.progress<.7){if(b.maxY<last-.01)wrong.push('sinks '+l);last=b.maxY;}}
   else{assert.notDeepEqual(spec.materials,whole.materials,l+' duller');if(o.condition<.3)assert.notDeepEqual(spec.parts,whole.parts,l);}}}
 assert.deepEqual([...new Set(wrong)].slice(0,12),[]);
});
test('a quay looks to the water on every side: its crane hangs over the edge that is wet',()=>{for(const era of AGES)for(const [side,k,s] of [['+x',0,1],['-x',0,-1],['+z',2,1],['-z',2,-1]]){const spec=make('dock','skoldar',era,2,{waterSide:side}).make(),load=spec.parts.filter(p=>p.shape==='box'&&p.size[0]<.06&&p.size[2]<.06&&p.size[1]>1);assert.ok(load.length,'a rope');assert.ok(load[0].pos[k]*s>1.4,`${era} ${side} ${load[0].pos}`);}});
