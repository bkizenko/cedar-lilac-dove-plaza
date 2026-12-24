// node --import ./scripts/game-loader.mjs tools/visual/export-skeletons.mjs out.json   (rest joints and proportions of the live rig)
import fs from 'node:fs';
const root=new URL('../../',import.meta.url);const m=await import(new URL('src/scene/animalModels.ts',root)),s=await import(new URL('src/scene/animalSpecs.ts',root));
const out={};for(const id of s.QUAD_IDS)for(const sex of['f','m']){const q=m.quadModel(id,sex,1),r=m.restMatrices(q.bones);out[id+'_'+sex]={L:q.L,spec:q.spec,feetY:q.feetY,bones:q.bones.map(b=>({...b,m:[...r.get(b.id).elements]})),tris:q.tris};}
fs.writeFileSync(process.argv[2],JSON.stringify(out));
