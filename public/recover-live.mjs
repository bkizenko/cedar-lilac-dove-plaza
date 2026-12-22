// Emergency memory-only export. Does not alter the running game or its save slots.
export function recover(engine=window.__engine) {
  const g=engine?.game;
  if (!g?.state?.units?.length || !g.started) throw new Error('No running village found. Leave the game open.');
  const s=g.state;
  const key=e=>e ? `${'kind' in e ? e.kind : 'critter'}:${e.id}` : null;
  const snapshot={
    version:17,demographicVersion:1,cargoVersion:1,savedAt:Date.now(),
    state:{...s,selBld:null,placing:null,pendingAge:false,particles:[],floaters:[],
      units:s.units.map(u=>({...u,selected:false,node:key(u.node),target:key(u.target)})),
      buildings:s.buildings.map(b=>({...b,selected:false})),
      projectiles:s.projectiles.map(p=>({...p,target:key(p.target)}))},
    vision:Array.from(g.observedVision()),visAge:Array.from(g.observedVisionAge()),
    looted:[...g.looted],chopMarks:[...g.chopMarks],seaT:g.seaT,calamityT:g.calamityT,tradeTeam:g.tradeTeam
  };
  const json=JSON.stringify(snapshot);
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;
  a.download='hearthwild-live-recovery-'+s.seed+'-'+Math.floor(s.time)+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return {file:a.download,bytes:json.length,units:s.units.length,time:s.time};
}
