// In-page helpers for the play-test tour. Installed into the game page as window.__pt
// after every boot/reload. They only read state or call the same Engine/Game methods the
// UI calls; anything that changes state to get past a gate is reported as an "assist".
export const PAGE_HELPERS = String.raw`(() => {
  const E = () => window.__engine, G = () => window.__engine.game;
  const Y = () => G().state.yearLength || 1800;
  const pt = {};
  pt.calendar = () => { const t = G().state.time, y = Y(); return {time: t, year: Math.floor(t / y), phase: Math.floor((t % y) / (y / 4)), season: ['spring','summer','autumn','winter'][Math.floor((t % y) / (y / 4))]}; };
  pt.people = () => G().state.units.filter(u => u.team === 0 && u.hp > 0 && !u.prisoner);
  pt.home = () => { const p = pt.people(); if (!p.length) { const c = G().campOf(0); return {x: c.x, z: c.z}; } return {x: p.reduce((n, u) => n + u.x, 0) / p.length, z: p.reduce((n, u) => n + u.z, 0) / p.length}; };
  pt.mine = (type) => G().state.buildings.filter(b => b.team === 0 && b.hp > 0 && (!type || b.type === type));
  pt.facts = () => { const g = G(), t = g.tribe(0), c = pt.calendar(); return {seed: g.state.seed, worldgen: g.state.worldgenVersion ?? 1, time: Math.round(c.time * 10) / 10, year: c.year, season: c.season, speed: g.state.speed, paused: !!g.state.paused, ended: g.state.ended ?? null, people: pt.people().length, food: Math.round(t.food), wood: Math.round(t.wood), stone: Math.round(t.stone), buildings: pt.mine().map(b => b.type + (b.build >= 1 ? '' : '(site)')).sort().join(','), boats: (g.state.boats || []).filter(b => b.team === 0 && b.hp > 0).length, simulationErrors: [...(g.simulationErrors || [])].slice(0, 5), encounter: !!g.state.encounter}; };
  pt.findSite = (type, near, rMin = 6, rMax = 160, stepR = 4) => {
    const g = G(), issues = {};
    for (let r = rMin; r <= rMax; r += stepR) {
      const n = Math.max(12, Math.round(r * 0.6));
      for (let a = 0; a < n; a++) {
        const x = near.x + Math.cos(a / n * Math.PI * 2) * r, z = near.z + Math.sin(a / n * Math.PI * 2) * r;
        const is = g.placementIssue(type, x, z, 0);
        if (!is) return {x, z, r};
        issues[is] = (issues[is] || 0) + 1;
      }
    }
    return {issues: Object.entries(issues).sort((a, b) => b[1] - a[1]).slice(0, 4)};
  };
  pt.focus = (x, z, dist) => { const e = E(), g = G(); e.view.look.set(x, g.height(x, z) + 0.5, z); if (dist) e.view.dist = dist; };
  pt.project = (x, z, yOff = 0) => { const e = E(), g = G(), p = e.view.project(x, g.height(x, z) + yOff, z), r = e.canvas.getBoundingClientRect(); return {x: p.x + r.left, y: p.y + r.top, behind: !!p.behind, inView: !p.behind && p.x > 0 && p.y > 0 && p.x < r.width && p.y < r.height}; };
  pt.finish = (b) => { b.build = 1; b.hp = b.maxHp; G().state.walkDirty = true; };
  pt.byId = (id) => G().state.buildings.find(b => b.id === id);
  pt.unit = (id) => G().state.units.find(u => u.id === id);
  // Death watch: last-known vitals of every team-0 person; anyone who disappears or reaches hp 0 is logged
  // to window.__ptWatch.deaths ("gone" also covers people who left the village alive, e.g. emigrants).
  pt.watch = () => {
    const g = G(), W = (window.__ptWatch ??= {live: new Map(), deaths: []}), now = new Set(), c = pt.calendar();
    for (const u of g.state.units) if (u.team === 0 && !u.prisoner && u.hp > 0) { now.add(u.id); W.live.set(u.id, {id: u.id, type: u.type, hp: Math.round(u.hp), maxHp: u.maxHp, hunger: u.hunger === undefined ? undefined : Math.round(u.hunger * 100) / 100, thirstSeconds: u.thirstSeconds === undefined ? undefined : Math.round(u.thirstSeconds), coldSeconds: u.coldSeconds === undefined ? undefined : Math.round(u.coldSeconds), sick: (u.sickUntil || 0) > g.state.time, order: u.order, reason: u.workReason}); }
    for (const [id, v] of W.live) if (!now.has(id)) { const u = g.state.units.find((x) => x.id === id); W.deaths.push({...v, outcome: u ? (u.hp <= 0 ? 'died' : u.team !== 0 ? 'left the village' : 'captured') : (v.hp <= Math.max(2, (v.maxHp || 0) * 0.1) ? 'died' : 'gone'), at: Math.round(g.state.time), when: 'year ' + c.year + ' ' + c.season, food: Math.round(g.tribe(0).food), wood: Math.round(g.tribe(0).wood)}); W.live.delete(id); }
    if (W.deaths.length > 60) W.deaths.splice(0, W.deaths.length - 60);
  };
  // Advance the simulation like the frame loop does at the current speed (largest step the game allows), until a predicate or a budget of sim seconds.
  // Stops early (and says why) on an encounter dialog, game end, or a simulation error, so the node side can react.
  pt.run = (simSeconds, untilSrc, wallMs = 6000) => {
    const g = G(), until = untilSrc ? new Function('g', 'pt', 'return (' + untilSrc + ')') : null;
    const t0 = g.state.time, w0 = performance.now(), err0 = (g.simulationErrors || []).length;
    let unpaused = 0, steps = 0;
    while (g.state.time - t0 < simSeconds) {
      if (until && until(g, pt)) return {done: 'until', advanced: g.state.time - t0, steps, unpaused};
      if (g.state.encounter) return {done: 'encounter', advanced: g.state.time - t0, steps, unpaused};
      if (g.state.ended) return {done: 'ended', advanced: g.state.time - t0, steps, unpaused};
      if ((g.simulationErrors || []).length > err0) return {done: 'sim-error', advanced: g.state.time - t0, steps, unpaused};
      if (g.state.paused) { g.state.paused = false; unpaused++; }
      const spd = g.state.speed >= 8 ? 8 : g.state.speed >= 3 ? 4 : g.state.speed === 2 ? 2 : 1;
      if (steps % 8 === 0) pt.watch();
      const before = g.state.time; g.step(0.5 / spd); steps++;
      if (g.state.time === before && steps > 50 && g.state.time - t0 === 0) return {done: 'stuck', advanced: 0, steps, unpaused};
      if (performance.now() - w0 > wallMs) return {done: 'slice', advanced: g.state.time - t0, steps, unpaused};
    }
    pt.watch();
    if (until && until(g, pt)) return {done: 'until', advanced: g.state.time - t0, steps, unpaused};
    return {done: 'budget', advanced: g.state.time - t0, steps, unpaused};
  };
  pt.render = () => { const r = E().view.renderer, gl = r.getContext(); return {calls: r.info.render.calls, triangles: r.info.render.triangles, contextLost: gl.isContextLost()}; };
  window.__pt = pt;
  return true;
})()`;
