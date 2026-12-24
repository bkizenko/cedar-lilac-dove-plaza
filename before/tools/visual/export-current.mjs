// the animals as the game draws them now, posed at rest, for before/after sheets
import fs from 'node:fs';import * as THREE from 'three';
const m=await import(new URL('../../src/scene/animalModels.ts',import.meta.url));const out={};
for(const [id,sex] of [['cattle','f'],['goat','m'],['sheep','f']]){const q=m.quadModel(id,sex,1),r=m.restMatrices(q.bones),v=[],n=[],c=[],t=[];const feet=Math.min(...Object.values(q.feetY));
 for(const b of q.bones){let g=q.geo[b.part];if(!g)continue;g=g.clone().applyMatrix4(r.get(b.id));const o=v.length/3;v.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);if(g.attributes.color)c.push(...g.attributes.color.array);else for(let i=0;i<g.attributes.position.count*3;i++)c.push(.4);const ix=g.index?[...g.index.array]:[...Array(g.attributes.position.count).keys()];t.push(...ix.map(i=>i+o));}
 out[id]={v,n,c,t,feet};}
fs.writeFileSync(process.argv[2],JSON.stringify(out));
