// Tour stops, in order. Each stop drives the real page (window.__engine plus real mouse/keyboard where
// practical), records failures with ctx.fail(kind, title, detail, facts) and state changes that get past a
// gate with ctx.assist(text). Kinds: crash | data-loss | blocked-flow | wrong-visual.
import {PAGE_HELPERS} from './page-helpers.mjs';
const FORCE = {force: true, timeout: 30000, noWaitAfter: true};

/** Real placement: arm the tool, aim the camera at the site, move the mouse there and click (or drag). */
async function placeByClick(ctx, type, site, {drag = null, dist = 45} = {}) {
  const {page} = ctx;
  const before = await page.evaluate((t) => window.__pt.mine(t).map((b) => b.id), type);
  await page.evaluate(([x, z, d]) => window.__pt.focus(x, z, d), [site.x, site.z, dist]);
  await ctx.frames(2);
  await page.evaluate((t) => { const e = window.__engine; if (e.game.state.placing !== t) e.setPlacing(t); }, type);
  const armed = await page.evaluate((t) => ({placing: window.__engine.game.state.placing === t, banner: window.__engine.game.state.banner}), type);
  if (!armed.placing) return {placed: null, armed: false, banner: armed.banner};
  await page.waitForTimeout(400);
  // The HUD (placement card, tray, map) can cover the site; slide the camera target toward the viewer
  // until the site projects onto bare canvas, as a player would scroll the view.
  let a = null;
  for (const d of [0, 10, 20, 30, 40, -15]) {
    await page.evaluate(([x, z, d, dist]) => { const v = window.__engine.view, c = v.camera.position, L = Math.hypot(c.x - x, c.z - z) || 1; window.__pt.focus(x + (c.x - x) / L * d, z + (c.z - z) / L * d, dist); }, [site.x, site.z, d, dist]);
    await ctx.frames(3);
    a = await page.evaluate(([x, z]) => { const p = window.__pt.project(x, z), el = document.elementFromPoint(p.x, p.y); return {...p, bare: el === window.__engine.canvas, over: el ? el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') : null}; }, [site.x, site.z]);
    if (a.inView && a.bare) break;
  }
  const card = await page.evaluate(() => { const r = document.querySelector('.hw-place')?.getBoundingClientRect(); return r ? {x: r.x, y: r.y, w: r.width, h: r.height, coversCentre: r.left < innerWidth / 2 && r.right > innerWidth / 2 && r.top < innerHeight * 0.6} : null; });
  if (card?.coversCentre && !ctx.placeCardFiled) { ctx.placeCardFiled = true; ctx.fail('wrong-visual', 'Placement card covers the middle of the screen at 1280x800', `While placing a ${type}, the "Placing" card (.hw-place) is ${Math.round(card.w)}x${Math.round(card.h)} px at (${Math.round(card.x)}, ${Math.round(card.y)}): it wraps into a tall box above the tray and covers the screen centre, where the camera puts the village and the build ghost. Clicks there hit the card, not the ground.`, card); }
  if (!a.inView || !a.bare) return {placed: null, armed: true, banner: `site not reachable on bare canvas (over ${a.over})`, screen: a};
  await page.mouse.move(a.x - 20, a.y - 10); await page.waitForTimeout(200);
  await page.mouse.move(a.x, a.y, {steps: 4}); await ctx.frames(1);
  await page.mouse.down();
  if (drag) {
    const b = await page.evaluate(([x, z]) => window.__pt.project(x, z), [drag.x, drag.z]);
    await page.mouse.move(b.x, b.y, {steps: 8}); await page.waitForTimeout(400);
  }
  await page.mouse.up();
  await ctx.frames(2);
  const after = await page.evaluate(([t, ids]) => ({ids: window.__pt.mine(t).map((b) => b.id).filter((id) => !ids.includes(id)), banner: window.__engine.game.state.banner, placing: window.__engine.game.state.placing}), [type, before]);
  if (after.placing) { await page.evaluate(() => window.__engine.setPlacing(null)); }
  return {placed: after.ids[0] ?? null, ids: after.ids, armed: true, banner: after.banner, screen: a};
}

/** Click-place, falling back to Game.placeBuilding (recorded as an assist plus a bug) so later stops can run. */
async function placeOrAssist(ctx, type, site, label, opts) {
  const r = await placeByClick(ctx, type, site, opts);
  if (r.placed) return r.placed;
  ctx.fail('blocked-flow', `${label}: clicking a valid site did not place it`, `placementIssue() reported the site (${Math.round(site.x)}, ${Math.round(site.z)}) as valid, the ${type} tool was ${r.armed ? 'armed' : 'NOT armed'}, the mouse was moved to the projected screen point ${r.screen ? `(${Math.round(r.screen.x)}, ${Math.round(r.screen.y)})` : '(n/a)'} and clicked, but no ${type} appeared. Banner: "${r.banner ?? ''}".`);
  const id = await ctx.ev(([t, x, z]) => { const g = window.__engine.game, before = new Set(g.state.buildings.map((b) => b.id)); g.placeBuilding(t, x, z, 0); return g.state.buildings.find((b) => !before.has(b.id) && b.team === 0)?.id ?? null; }, [type, site.x, site.z]);
  if (id) ctx.assist(`${label}: placed with Game.placeBuilding after the click failed`);
  return id;
}

/** Wait for villagers to finish a site; finish it by assist (and file a bug) when the budget runs out. */
async function waitBuilt(ctx, id, label, budget = 420) {
  if (!id) return false;
  const r = await ctx.advance(budget, `(()=>{const b=pt.byId(${id});return !b||b.build>=1})()`);
  const s = await ctx.ev((i) => { const b = window.__pt.byId(i); return b ? {build: b.build, hp: b.hp} : null; }, id);
  if (!s) { ctx.fail('blocked-flow', `${label}: the site vanished before it was built`, `Building ${id} disappeared while waiting (${Math.round(r.advanced)} sim s).`); return false; }
  if (s.build >= 1) { ctx.note(`${label} finished by villagers after ${Math.round(r.advanced)} sim s`); return true; }
  ctx.fail('blocked-flow', `${label}: villagers did not finish the site in ${budget} sim seconds`, `Site ${id} reached ${Math.round(s.build * 100)}% in ${Math.round(r.advanced)} sim s (stop reason: ${r.done}).`, await ctx.facts());
  await ctx.ev((i) => window.__pt.finish(window.__pt.byId(i)), id);
  ctx.assist(`${label}: construction finished by the tour (site ${id})`);
  return true;
}

async function topUp(ctx, need, why) {
  const got = await ctx.ev((n) => { const t = window.__engine.game.tribe(0), add = {}; for (const [k, v] of Object.entries(n)) if ((t[k] || 0) < v) { add[k] = Math.ceil(v - (t[k] || 0)); t[k] = v; } return add; }, need);
  if (Object.keys(got).length) ctx.assist(`${why}: stores topped up by ${JSON.stringify(got)}`);
}

async function openMenu(page) {
  const menu = page.getByRole('button', {name: 'Menu', exact: true}).first();
  if (await menu.count() && (await menu.getAttribute('aria-expanded')) !== 'true') await menu.click({force: true, timeout: 30000}).catch(() => {});
  await page.waitForTimeout(2500);
}
async function closeOverlays(page) { await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(300); }

export const STOPS = [
  {
    id: 'new-world', title: 'New world', needsVillage: false,
    steps: 'Boot a fresh profile (loading screen), open Menu > World, press "New world", watch the loading screen through to the first frame, then check the generation (21), the camera and the band.',
    async run(ctx) {
      const {page} = ctx;
      await ctx.boot();
      // Loading flow on first boot: the overlay must have shown at least one stage and be gone once the game runs.
      const bootLoad = await ctx.loadEvents(0);
      ctx.note('boot loading screen: ' + (bootLoad.map((e) => e.stage ?? 'hidden').join(' > ') || 'never shown'));
      if (bootLoad.length && bootLoad.at(-1).stage !== null) ctx.fail('wrong-visual', 'Loading screen is still up after the first world started', `The .hw-loading overlay is still on screen (stage "${bootLoad.at(-1).stage}") although game.started is true. Events: ${JSON.stringify(bootLoad)}`);
      const gen0 = await ctx.ev(() => window.__engine.game.state.worldgenVersion ?? 1);
      ctx.note(`first-visit world generation: ${gen0}`);
      const boot = await ctx.ev(() => { const g = window.__engine.game, c = g.campOf(0), h = window.__pt.home(), L = window.__engine.view.look; return {seed: g.state.seed, camp: c, home: h, look: {x: L.x, z: L.z}}; });
      ctx.note(`boot world seed ${boot.seed}`);
      // The world a first-time visitor gets (Engine.begin -> Game.reset() with no seed).
      const first = await ctx.ev(() => { const g = window.__engine.game, c = g.campOf(0), h = window.__pt.home(), L = window.__engine.view.look; return {seed: g.state.seed, camp: {x: c.x, z: c.z}, home: h, look: {x: L.x, z: L.z}, campDist: Math.hypot(c.x - h.x, c.z - h.z), lookDist: Math.hypot(L.x - h.x, L.z - h.z), campSites: g.state.campSites, worldCamps: g.world.camps.filter((k) => k.team === 0), options: g.world.options}; });
      if (first.campDist > 40 || first.lookDist > 40) {
        ctx.current.firstVisitShot = await ctx.shot('01a-first-visit-world');
        ctx.fail('wrong-visual', `First-visit world: home anchor and opening camera are ~${Math.round(Math.max(first.campDist, first.lookDist))} m from the band, on unexplored fog`, `On a fresh profile the game boots straight into a world (seed ${first.seed}). game.campOf(0) returns state.campSites[0] = ${JSON.stringify(first.campSites)}, but the villagers stand around (${Math.round(first.home.x)}, ${Math.round(first.home.z)}), next to world.camps[team 0] = ${JSON.stringify(first.worldCamps)}. The camera opens on campOf(0) (look ${JSON.stringify({x: Math.round(first.look.x), z: Math.round(first.look.z)})}), so the first screen is white fog with the band off to one side (see 01a-first-visit-world.png). This world is generation ${gen0} (Engine.begin calls game.reset() with no seed, which defaults to worldgenVersion 18), while Menu > New world makes generation 21. Everything keyed on campOf(0) (Home focus, first-needs pins, camp seed patch / crop-trial anchor) aims at empty ground. Worlds made with Menu > World > New world do not show this.`, first, ctx.current.firstVisitShot);
      }
      await openMenu(page);
      const worldTab = page.getByRole('button', {name: 'World', exact: true}).or(page.getByRole('tab', {name: 'World', exact: true})).first();
      if (await worldTab.count()) await ctx.press(worldTab).catch(() => {});
      const btn = page.getByRole('button', {name: 'New world', exact: true}).first();
      let via = 'ui';
      const tNew = await ctx.now();
      if (await btn.count() && await btn.isVisible().catch(() => false)) {
        await btn.scrollIntoViewIfNeeded().catch(() => {});
        await ctx.press(btn);
      } else {
        const summary = page.locator('summary', {hasText: 'New world'}).first();
        if (await summary.count()) { await summary.click(FORCE).catch(() => {}); await page.waitForTimeout(300); }
        if (await btn.count() && await btn.isVisible().catch(() => false)) await ctx.press(btn);
        else { via = 'engine'; ctx.fail('blocked-flow', 'New world: no visible "New world" button after opening Menu', 'Menu was opened but no visible button named "New world" was found; the tour called engine.configureNewWorld({}) instead.'); await ctx.ev(() => window.__engine.configureNewWorld({})); }
      }
      await page.waitForFunction((s) => window.__engine.game.state.seed !== s && window.__engine.game.started, boot.seed, {timeout: 90000}).catch(() => {});
      await closeOverlays(page);
      await page.waitForTimeout(2500);
      const w = await ctx.ev(() => { const g = window.__engine.game, c = g.campOf(0), h = window.__pt.home(), L = window.__engine.view.look; return {seed: g.state.seed, people: window.__pt.people().length, camp: {x: c.x, z: c.z}, home: h, look: {x: L.x, z: L.z}, campDist: Math.hypot(c.x - h.x, c.z - h.z), lookDist: Math.hypot(L.x - h.x, L.z - h.z), homeVisible: g.visibleAt(h.x, h.z), lookVisible: g.visibleAt(L.x, L.z), render: window.__pt.render(), worldCamps: g.world.camps.filter((k) => k.team === 0), campSites: g.state.campSites}; });
      ctx.note(`new world via ${via}: seed ${w.seed}, ${w.people} people`);
      const newLoad = await ctx.loadEvents(tNew);
      const gen = await ctx.ev(() => window.__engine.game.state.worldgenVersion ?? 1);
      ctx.note(`new world generation ${gen}; loading screen: ` + (newLoad.map((e) => (e.stage ?? 'hidden') + '@' + Math.round((e.t - tNew) / 100) / 10 + 's').join(' > ') || 'never shown'));
      if (gen !== 21) ctx.fail('wrong-visual', `New world: Menu > New world made a generation ${gen} world, expected 21`, `state.worldgenVersion is ${gen} after pressing New world (Engine.restart defaults to 21).`);
      if (!newLoad.some((e) => e.stage)) ctx.note('the loading screen did not show for New world (either too fast to see, or not wired to this path)');
      if (newLoad.length && newLoad.at(-1).stage !== null) ctx.fail('wrong-visual', 'New world: the loading screen stays up after the new world is running', `Last loading event: ${JSON.stringify(newLoad.at(-1))}`);
      if (w.seed === boot.seed) ctx.fail('blocked-flow', 'New world: pressing "New world" did not create a new world', 'The world seed is unchanged after pressing New world and waiting 90 s.', w);
      if (!w.people) ctx.fail('blocked-flow', 'New world: the fresh world has no villagers', 'No living team-0 people after creating the world.', w);
      if (!w.render.calls) ctx.fail('wrong-visual', 'New world: the renderer submits no draw calls', 'renderer.info.render.calls is 0 after the world loads.', w);
      if (w.lookDist > 40) ctx.fail('wrong-visual', 'New world: the camera opens away from the villagers, on unexplored fog', `The opening camera looks at (${Math.round(w.look.x)}, ${Math.round(w.look.z)}), ${Math.round(w.lookDist)} m from the villagers' centre (${Math.round(w.home.x)}, ${Math.round(w.home.z)}). The screen shows white fog instead of the band.`, w);
      if (w.campDist > 40) ctx.fail('wrong-visual', 'New world: campOf(0) / state.campSites points ~' + Math.round(w.campDist) + ' m away from where the band actually spawned', `game.campOf(0) returns state.campSites[0] = (${Math.round(w.camp.x)}, ${Math.round(w.camp.z)}) but the people stand around (${Math.round(w.home.x)}, ${Math.round(w.home.z)}) next to world.camps[team 0] = ${JSON.stringify(w.worldCamps)}. Everything keyed on campOf(0) (Home focus, first-needs pins, camp seed patch, crop-trial anchor) aims at empty ground.`, w);
      // Show the band for the screenshot.
      await ctx.focusHome();
      // Real Home button press as a second check.
      await page.evaluate(() => window.__engine.focusHome());
      await page.waitForTimeout(800);
      const after = await ctx.ev(() => { const h = window.__pt.home(), L = window.__engine.view.look; return Math.hypot(L.x - h.x, L.z - h.z); });
      if (after > 40) ctx.note(`Home focus lands ${Math.round(after)} m from the villagers`);
      await ctx.focusHome();
    },
  },
  {
    id: 'place-hall', title: 'Place the hall',
    steps: 'Arm the town hall, aim at a valid site near the band, click; wait for villagers to raise it.',
    async run(ctx) {
      await closeOverlays(ctx.page);
      const site = await ctx.ev(() => window.__pt.findSite('townhall', window.__pt.home(), 6, 140));
      if (site.x === undefined) { ctx.fail('blocked-flow', 'Place hall: no valid hall site within 140 m of the band', 'placementIssue() rejected every candidate: ' + JSON.stringify(site.issues)); return; }
      const id = await placeOrAssist(ctx, 'townhall', site, 'Place hall');
      if (!id) { ctx.fail('blocked-flow', 'Place hall: hall could not be placed at all', 'Neither the click nor Game.placeBuilding produced a town hall.'); return; }
      ctx.hallId = id;
      // Play like a player: switch village Auto work on from the left rail so idle people gather and build.
      const auto = ctx.page.getByRole('button', {name: 'Auto work off', exact: true}).first();
      if (await auto.count()) {
        const cover = await auto.evaluate((b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b.contains(e) ? null : {rect: {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height)}, by: e ? (e.closest('section,aside,div[class]')?.className || e.tagName) : 'nothing', text: e ? (e.closest('section,aside,div')?.textContent || '').trim().slice(0, 80) : ''}; });
        if (cover) {
          ctx.fail('wrong-visual', 'Left rail: the "Auto work" button is covered by another HUD card', `At 1280x800 the rail button "Auto work off" at ${JSON.stringify(cover.rect)} is underneath "${cover.by}" ("${cover.text}…"), so a click there hits the card. The tour pressed the button with element.click().`, cover);
          await auto.evaluate((b) => b.click()); await ctx.frames(2);
        } else await ctx.press(auto).catch(() => {});
      }
      const autoOn = await ctx.ev(() => window.__engine.game.state.autoWorkEnabled !== false);
      if (!autoOn) { ctx.fail('blocked-flow', 'Auto work: the rail toggle did not switch Auto work on', 'Clicked the "Auto work off" rail button; state.autoWorkEnabled is still false.'); await ctx.ev(() => window.__engine.game.setAutoWork(true)); ctx.assist('Auto work: switched on with game.setAutoWork(true)'); }
      else ctx.note('Auto work switched on from the rail');
      await waitBuilt(ctx, id, 'Town hall', 420);
      const b = await ctx.ev((i) => { const b = window.__pt.byId(i); return {x: b.x, z: b.z}; }, id);
      await ctx.ev(([x, z]) => window.__pt.focus(x, z, 45), [b.x, b.z]); await ctx.frames(3);
    },
  },
  {
    id: 'fields', title: 'Lay out fields',
    steps: 'Arm Farm, drag a rectangle on open ground near the hall.',
    async run(ctx) {
      const gate = await ctx.ev(() => { const e = window.__engine; e.setPlacing('farm'); const ok = e.game.state.placing === 'farm', banner = e.game.state.banner; if (ok) e.setPlacing(null); return {ok, banner}; });
      if (!gate.ok) {
        ctx.note(`Farm tool gated: "${gate.banner}"`);
        await ctx.ev(() => { const t = window.__engine.game.tribe(0); t.cultivated = ['grain']; t.seeds = Math.max(t.seeds || 0, 60); t.cropSamples = {...(t.cropSamples || {}), grain: Math.max(t.cropSamples?.grain || 0, 20)}; });
        ctx.assist('Fields: cultivation gate skipped (tribe.cultivated=[grain], 60 seeds) — the seed-trial chain was not played');
      }
      const near = await ctx.ev((id) => { const b = id && window.__pt.byId(id); return b ? {x: b.x, z: b.z} : window.__pt.home(); }, ctx.hallId);
      const site = await ctx.ev((n) => window.__pt.findSite('farm', n, 14, 120), near);
      if (site.x === undefined) { ctx.fail('blocked-flow', 'Fields: no valid field site within 120 m of the hall', JSON.stringify(site.issues)); return; }
      const corner = await ctx.ev((s) => { const g = window.__engine.game; for (const [dx, dz] of [[24, 18], [-24, 18], [24, -18], [-24, -18], [20, 14], [-20, 14], [20, -14], [-20, -14], [16, 12], [-16, -12]]) if (!g.placementIssue('farm', s.x + dx, s.z + dz, 0)) return {x: s.x + dx, z: s.z + dz}; return {x: s.x + 20, z: s.z + 14}; }, site);
      let r = await placeByClick(ctx, 'farm', site, {drag: corner});
      let ids = r.ids || [];
      if (!ids.length) {
        ctx.fail('blocked-flow', 'Fields: dragging a field rectangle on a valid site laid out nothing', `Drag from (${Math.round(site.x)}, ${Math.round(site.z)}) to (${Math.round(corner.x)}, ${Math.round(corner.z)}). Banner: "${r.banner ?? ''}".`);
        const id = await ctx.ev(([x, z]) => { const g = window.__engine.game, before = new Set(g.state.buildings.map((b) => b.id)); g.placeBuilding('farm', x, z, 0); return g.state.buildings.find((b) => !before.has(b.id) && b.team === 0)?.id ?? null; }, [site.x, site.z]);
        if (id) { ids = [id]; ctx.assist('Fields: field placed with Game.placeBuilding after the drag failed'); }
      }
      ctx.farmIds = ids;
      ctx.note(`${ids.length} field(s) laid out; banner "${r.banner ?? ''}"`);
      if (!ids.length) ctx.fail('blocked-flow', 'Fields: no field could be placed', 'Even Game.placeBuilding refused the site.');
      await ctx.advance(30);
    },
  },
  {
    id: 'first-harvest', title: 'First harvest', shot: false,
    steps: 'Run the year on until a field is harvested (crop.remaining falls after ripening) or the year ends.',
    async run(ctx) {
      if (!ctx.farmIds?.length) { ctx.fail('blocked-flow', 'First harvest: no field to harvest', 'The fields stop placed nothing.'); return; }
      const until = `(()=>{const m=(window.__ptH??={});let hit=false;for(const b of pt.mine('farm')){const c=b.crop;if(!c)continue;m[b.id]=Math.max(m[b.id]||0,c.remaining||0);if(m[b.id]>0&&c.remaining<m[b.id]-0.25)hit=true;}return hit;})()`;
      const yearEnd = await ctx.ev(() => { const y = window.__engine.game.state.yearLength || 1800; return y - (window.__engine.game.state.time % y) + 5; });
      const r = await ctx.advance(yearEnd, until);
      const crops = await ctx.ev(() => window.__pt.mine('farm').map((b) => ({id: b.id, build: b.build, crop: b.crop, maxRemaining: (window.__ptH || {})[b.id] ?? 0})));
      ctx.note(`harvest wait: ${Math.round(r.advanced)} sim s, ${r.done}, encounters closed ${r.encounters}`);
      if (r.done !== 'until') ctx.fail('blocked-flow', 'First harvest: no field was harvested in the first year', `Ran ${Math.round(r.advanced)} sim s to the end of the year (stop: ${r.done}); no field's crop.remaining dropped after ripening.`, {crops, ...(await ctx.facts())});
      await ctx.focusHome();
      await ctx.ev((ids) => { const b = window.__pt.byId(ids[0]); if (b) window.__pt.focus(b.x, b.z, 40); }, ctx.farmIds); await ctx.frames(3);
    },
  },
  {
    id: 'winter', title: 'Run into winter', shot: false,
    steps: 'Keep the village running until the calendar reaches winter; check everyone is still alive and the scene renders.',
    async run(ctx) {
      const p0 = (await ctx.facts()).people;
      const r = await ctx.advance(2000, `pt.calendar().phase===3`);
      const f = await ctx.facts();
      ctx.note(`winter after ${Math.round(r.advanced)} sim s: year ${f.year} ${f.season}, ${f.people} people (was ${p0}), food ${f.food}`);
      if (r.done !== 'until') ctx.fail('blocked-flow', 'Winter: the calendar never reached winter', `Stop reason ${r.done} after ${Math.round(r.advanced)} sim s.`, f);
      if (!f.people) ctx.fail('blocked-flow', 'Winter: the whole village died before winter', 'No living people.', f);
      const render = await ctx.ev(() => window.__pt.render());
      if (!render.calls || render.contextLost) ctx.fail('wrong-visual', 'Winter: the scene stopped rendering', JSON.stringify(render), f);
      await ctx.focusHome();
    },
  },
  {
    id: 'bridge-hauler', title: 'Build a bridge and send a hauler across',
    steps: 'Find a narrow river, arm Bridge and click it (automatic crossing), wait for the build, then walk a villager over the deck to the far bank.',
    async run(ctx) {
      const scan = `(()=>{const g=window.__engine.game,h=window.__pt.home(),issues={};let best=null;for(let r=8;r<=520&&!best;r+=6){const n=Math.max(12,Math.round(r*0.5));for(let a=0;a<n;a++){const x=h.x+Math.cos(a/n*Math.PI*2)*r,z=h.z+Math.sin(a/n*Math.PI*2)*r;if(g.height(x,z)>g.waterAt(x,z)+.12)continue;const is=g.placementIssue('bridge',x,z,0);if(!is){best={x,z,r};break;}issues[is]=(issues[is]||0)+1;}}return best||{issues:Object.entries(issues).sort((a,b)=>b[1]-a[1]).slice(0,4)};})()`;
      let site = await ctx.ev(scan);
      if (site.x === undefined && JSON.stringify(site.issues).includes('Explore')) {
        await ctx.ev(() => { const g = window.__engine.game; g.vision.fill(2); });
        ctx.assist('Bridge: whole map revealed (vision.fill(2)) so both banks count as explored');
        site = await ctx.ev(scan);
      }
      if (site.x === undefined) { ctx.fail('blocked-flow', 'Bridge: no bridgeable river within 520 m of the village', 'Every wet candidate was rejected: ' + JSON.stringify(site.issues)); return; }
      await topUp(ctx, {wood: 200, stone: 60}, 'Bridge');
      const id = await placeOrAssist(ctx, 'bridge', site, 'Bridge', {dist: 40});
      if (!id) { ctx.fail('blocked-flow', 'Bridge: the bridge could not be placed', 'Neither click nor Game.placeBuilding produced a bridge.'); return; }
      await waitBuilt(ctx, id, 'Bridge', 600);
      const span = await ctx.ev((i) => { const b = window.__pt.byId(i); return b?.bridge ?? null; }, id);
      if (!span) { ctx.fail('blocked-flow', 'Bridge: the finished bridge has no span record', 'building.bridge is missing.'); return; }
      const res = await ctx.ev((s) => {
        const g = window.__engine.game, h = window.__pt.home(), L = Math.hypot(s.bx - s.ax, s.bz - s.az), ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L;
        const nearA = Math.hypot(s.ax - h.x, s.az - h.z) <= Math.hypot(s.bx - h.x, s.bz - h.z);
        const from = nearA ? {x: s.ax - ux * 6, z: s.az - uz * 6} : {x: s.bx + ux * 6, z: s.bz + uz * 6}, to = nearA ? {x: s.bx + ux * 6, z: s.bz + uz * 6} : {x: s.ax - ux * 6, z: s.az - uz * 6};
        const u = window.__pt.people().filter((u) => u.type === 'worker' && !u.boat).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
        if (!u) return null;
        g.state.walkDirty = true;
        g.clearSelect(); u.selected = true; g.issueMove(to.x, to.z);
        window.__ptHauler = {id: u.id, mx: (s.ax + s.bx) / 2, mz: (s.az + s.bz) / 2, to, deck: false, start: {x: u.x, z: u.z}};
        return {id: u.id, from, to, start: {x: u.x, z: u.z}, dist: Math.hypot(u.x - from.x, u.z - from.z)};
      }, span);
      if (!res) { ctx.fail('blocked-flow', 'Bridge: no villager available to cross', 'No living worker.'); return; }
      ctx.note(`hauler ${res.id} ordered across from ${Math.round(res.dist)} m short of the near bank`);
      const r = await ctx.advance(360, `(()=>{const h=window.__ptHauler,u=pt.unit(h.id);if(!u)return true;if(Math.hypot(u.x-h.mx,u.z-h.mz)<3)h.deck=true;return h.deck&&Math.hypot(u.x-h.to.x,u.z-h.to.z)<3;})()`);
      const end = await ctx.ev(() => { const h = window.__ptHauler, u = window.__pt.unit(h.id); return {alive: !!u, deck: h.deck, at: u ? {x: Math.round(u.x), z: Math.round(u.z)} : null, toGo: u ? Math.round(Math.hypot(u.x - h.to.x, u.z - h.to.z)) : null, order: u?.order, reason: u?.workReason}; });
      ctx.note(`hauler ${end.deck ? 'walked over the deck' : 'reached the far side without stepping on the deck (forded or walked round)'}; ${end.toGo} m from target`);
      if (!(end.toGo !== null && end.toGo < 3)) ctx.fail('blocked-flow', 'Bridge: a villager ordered across the finished bridge did not reach the far bank', `Move order issued with issueMove (selection + target). After ${Math.round(r.advanced)} sim s (stop ${r.done}) the villager ${end.deck ? 'did' : 'never'} step on the deck and is ${end.toGo} m from the far-bank target. Order "${end.order}", reason "${end.reason ?? ''}".`, {span, ...res, end});
      await ctx.ev((s) => window.__pt.focus((s.ax + s.bx) / 2, (s.az + s.bz) / 2, 40), span); await ctx.frames(3);
    },
  },
  {
    id: 'dock-boat', title: 'Dock and boat',
    steps: 'Place a fishing dock by the water, wait for it, select it and press "Build … seats" in the dock panel; wait for the hull.',
    async run(ctx) {
      const {page} = ctx;
      let site = await ctx.ev(() => window.__pt.findSite('dock', window.__pt.home(), 6, 320, 3));
      if (site.x === undefined) { ctx.fail('blocked-flow', 'Dock: no valid dock site within 320 m', JSON.stringify(site.issues)); return; }
      await topUp(ctx, {wood: 160, stone: 40}, 'Dock and boat');
      const id = await placeOrAssist(ctx, 'dock', site, 'Dock', {dist: 40});
      if (!id) { ctx.fail('blocked-flow', 'Dock: the dock could not be placed', 'No dock appeared.'); return; }
      await waitBuilt(ctx, id, 'Dock', 420);
      await topUp(ctx, {wood: 120, stone: 20}, 'Boat hull');
      const boats0 = (await ctx.facts()).boats;
      await ctx.ev((i) => { const g = window.__engine.game, b = window.__pt.byId(i); g.clearSelect(); g.selectEntity(b); window.__pt.focus(b.x, b.z, 40); window.__engine.pushHud(); }, id);
      await ctx.frames(3);
      let btn = page.getByRole('button', {name: /^Build .*seats/}).first();
      if (!(await btn.count())) { await openMenu(page); btn = page.getByRole('button', {name: /^Build .*seats/}).first(); }
      if (!(await btn.count())) { ctx.fail('blocked-flow', 'Boat: no "Build … seats" button with the dock selected', 'Selected the finished dock (and opened Menu); the boat-building control (BoatControls) was not on screen.'); return; }
      if (await btn.isDisabled()) { const why = await page.locator('small').filter({hasText: /./}).allTextContents(); ctx.fail('blocked-flow', 'Boat: the build-hull button is disabled at a finished dock', 'Visible notes: ' + why.slice(0, 5).join(' | ')); return; }
      await btn.click(FORCE);
      await page.waitForTimeout(600);
      await closeOverlays(page);
      const r = await ctx.advance(420, `(window.__engine.game.state.boats||[]).filter(b=>b.team===0&&b.hp>0).length>${boats0}`);
      const f = await ctx.facts();
      if (f.boats <= boats0) ctx.fail('blocked-flow', 'Boat: a paid hull ordered at the dock never launched', `Waited ${Math.round(r.advanced)} sim s (stop ${r.done}).`, {...f, haulage: await ctx.ev(() => (window.__engine.game.state.haulageProjects || []).filter((p) => p.team === 0).map((p) => ({kind: p.kind, work: {progress: p.work?.progress, duration: p.work?.duration, paused: p.work?.paused}})))});
      else {
        ctx.note(`boat launched after ${Math.round(r.advanced)} sim s`);
        const b = await ctx.ev(() => { const b = window.__engine.game.state.boats.filter((b) => b.team === 0 && b.hp > 0).at(-1); window.__pt.focus(b.x, b.z, 35); return {x: b.x, z: b.z}; });
        await ctx.frames(3); void b;
      }
    },
  },
  {
    id: 'craft-tool', title: 'Craft a tool',
    steps: 'Raise a crafting shelter, select it, press "Make stone axe" in the production panel, wait for the axe.',
    async run(ctx) {
      const {page} = ctx;
      let id = await ctx.ev(() => window.__pt.mine('workshop').find((b) => b.build >= 1)?.id ?? null);
      if (!id) {
        const near = await ctx.ev((h) => { const b = h && window.__pt.byId(h); return b ? {x: b.x, z: b.z} : window.__pt.home(); }, ctx.hallId);
        const site = await ctx.ev((n) => window.__pt.findSite('workshop', n, 10, 120), near);
        if (site.x === undefined) { ctx.fail('blocked-flow', 'Craft: no site for a crafting shelter', JSON.stringify(site.issues)); return; }
        await topUp(ctx, {wood: 80, stone: 20}, 'Crafting shelter');
        id = await placeOrAssist(ctx, 'workshop', site, 'Crafting shelter');
        if (!id) { ctx.fail('blocked-flow', 'Craft: crafting shelter could not be placed', ''); return; }
        await waitBuilt(ctx, id, 'Crafting shelter', 360);
      }
      await topUp(ctx, {wood: 20, stone: 10}, 'Stone axe');
      const tools0 = await ctx.ev(() => { const g = window.__engine.game; return (g.tribe(0).items?.stoneAxe || 0) + window.__pt.people().filter((u) => u.workTools?.axe).length; });
      await ctx.ev((i) => { const g = window.__engine.game, b = window.__pt.byId(i); g.clearSelect(); g.selectEntity(b); window.__pt.focus(b.x, b.z, 35); window.__engine.pushHud(); }, id);
      await ctx.frames(3);
      let btn = page.getByRole('button', {name: 'Make stone axe', exact: true}).first();
      if (!(await btn.count())) { await openMenu(page); await page.waitForTimeout(800); btn = page.getByRole('button', {name: 'Make stone axe', exact: true}).first(); }
      if (await btn.count()) {
        await page.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Make stone axe'); return b && !b.disabled; }, {}, {timeout: 8000}).catch(() => {});
        for (let tries = 0; tries < 4 && await btn.isDisabled(); tries++) {
          const why = await page.locator('article[aria-label="Make stone axe"]').innerText().catch(() => '');
          ctx.note(`stone axe unavailable (try ${tries + 1}): ${why.replace(/\s+/g, ' ').slice(-140)}`);
          await closeOverlays(page); await ctx.advance(60);
          await ctx.ev((i) => { const g = window.__engine.game, b = window.__pt.byId(i); g.clearSelect(); g.selectEntity(b); window.__engine.pushHud(); }, id);
          await ctx.frames(3);
          btn = page.getByRole('button', {name: 'Make stone axe', exact: true}).first();
          if (!(await btn.count())) { await openMenu(page); btn = page.getByRole('button', {name: 'Make stone axe', exact: true}).first(); }
          if (!(await btn.count())) break;
        }
        if (await btn.count() && await btn.isDisabled()) {
          const issue = await page.locator('article[aria-label="Make stone axe"]').innerText().catch(() => '');
          ctx.fail('blocked-flow', 'Craft: "Make stone axe" stays disabled at a finished crafting shelter with materials in store', 'Retried after 4 x 60 sim s. Recipe card text: ' + issue.replace(/\s+/g, ' ').slice(0, 500) + '\n\nOpen workplace projects: ' + JSON.stringify(await ctx.ev((i) => (window.__engine.game.state.production?.projects || []).filter((p) => p.workplace === i && !['complete', 'lost'].includes(p.phase)).map((p) => ({recipe: p.recipe, phase: p.phase, pauseCause: p.pauseCause, actor: p.actorId})), id)));
          return;
        }
        await btn.click(FORCE);
      } else {
        ctx.fail('blocked-flow', 'Craft: no "Make stone axe" button with the crafting shelter selected', 'Selected the finished workshop and opened Menu; the Workplace recipes list had no stone-axe entry. The tour sent the same begin-production command directly.');
        const r = await ctx.ev((i) => window.__engine.dispatch({kind: 'begin-production', recipe: 'makeStoneAxe', workplaceId: i}).then((x) => x.reason).catch((e) => 'error: ' + e.message), id);
        ctx.note('dispatch begin-production: ' + r);
      }
      await page.waitForTimeout(500);
      await closeOverlays(page);
      const r = await ctx.advance(420, `((window.__engine.game.tribe(0).items?.stoneAxe||0)+pt.people().filter(u=>u.workTools?.axe).length)>${tools0}`);
      if (r.done !== 'until') ctx.fail('blocked-flow', 'Craft: a paid stone axe was never finished', `Waited ${Math.round(r.advanced)} sim s (stop ${r.done}); no stoneAxe in stores or in a worker's hands.`, {...(await ctx.facts()), projects: await ctx.ev(() => (window.__engine.game.state.production?.projects || []).filter((p) => p.team === 0).slice(-3).map((p) => ({recipe: p.recipe, phase: p.phase, pauseCause: p.pauseCause})))});
      else ctx.note(`stone axe finished after ${Math.round(r.advanced)} sim s`);
    },
  },
  {
    id: 'neighbour-trade', title: 'Meet a neighbour and trade',
    steps: 'Bring a villager next to a person of a neighbouring (non-hostile) community, answer the meeting dialog, open Trade, and confirm a fair bundle exchange.',
    async run(ctx) {
      const {page} = ctx;
      const setup = await ctx.ev(() => {
        const g = window.__engine.game, h = window.__pt.home(), met = g.state.contacts || [];
        const strangers = g.state.units.filter((u) => u.hp > 0 && u.team !== 0 && !u.prisoner && g.tribe(u.team) && !g.isFoe(0, u.team) && !u.trade && !u.tributeJourney && !u.envoy && !u.visit && u.coastalVoyageId === undefined && !u.boat && !u.escortId).sort((a, b) => (met.includes(a.team) - met.includes(b.team)) || Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
        const s = strangers[0]; if (!s) return {none: true, teams: [...new Set(g.state.units.filter((u) => u.team !== 0 && u.hp > 0).map((u) => u.team))].map((t) => ({t, foe: g.isFoe(0, t)}))};
        const me = window.__pt.people().filter((u) => u.type === 'worker' && !u.boat).sort((a, b) => ((a.carry > 0) - (b.carry > 0)) || Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
        if (!me) return {noWorker: true, people: window.__pt.people().length};
        const dist = Math.hypot(me.x - s.x, me.z - s.z), alreadyMet = met.includes(s.team);
        if (alreadyMet) g.state.contacts = met.filter((t) => t !== s.team);
        g.interruptMission(me); me.order = 'idle'; me.node = null; me.target = null; me.x = s.x + 2; me.z = s.z + 1; me.y = g.height(me.x, me.z); g.invalidateRoute(me);
        return {stranger: s.id, team: s.team, tribe: g.tribe(s.team).name, me: me.id, dist: Math.round(dist), alreadyMet};
      });
      if (setup.noWorker) { ctx.fail('blocked-flow', 'Neighbour: no villager free to walk to a neighbour', `The village has ${setup.people} living people and none is a worker on foot.`); return; }
      if (setup.none) { ctx.fail('blocked-flow', 'Neighbour: no non-hostile foreign person exists on the map', JSON.stringify(setup.teams)); return; }
      ctx.assist(`Neighbour: villager ${setup.me} moved next to ${setup.tribe} person ${setup.stranger} (was ${setup.dist} m away)${setup.alreadyMet ? '; contact list entry cleared so the meeting fires again' : ''}`);
      const r = await ctx.advance(30, `!!window.__engine.game.state.encounter`, {keepEncounter: true});
      const enc = await ctx.ev(() => window.__engine.game.state.encounter ?? null);
      if (!enc) { ctx.fail('blocked-flow', 'Neighbour: standing next to a neighbour never opened the meeting', `Advanced ${Math.round(r.advanced)} sim s (stop ${r.done}).`, await ctx.facts()); return; }
      const dialog = page.locator('dialog.encounter-dialog[open]');
      await dialog.waitFor({timeout: 8000}).catch(() => {});
      if (!(await dialog.count())) { ctx.fail('wrong-visual', 'Neighbour: encounter started in state but no meeting dialog is shown', JSON.stringify(enc)); return; }
      ctx.screenshotLater = await ctx.shot('09a-neighbour-meeting');
      const tradeRow = dialog.locator('button.fc-say[aria-expanded]').first();
      if (!(await tradeRow.count())) { ctx.fail('blocked-flow', 'Trade: the meeting dialog has no trade row', 'No button.fc-say[aria-expanded] in the dialog.'); await closeOverlays(page); return; }
      await tradeRow.click(FORCE); await page.waitForTimeout(500);
      // Physical bundle exchange: their carried goods for one of ours, within 3 m.
      const prep = await ctx.ev(([sid, mid]) => {
        const g = window.__engine.game, s = window.__pt.unit(sid), m = window.__pt.unit(mid), out = {};
        if (!s.carryType || !(s.carry > 0)) { s.carry = 10; s.carryType = 'food'; s.carryFood = 'provisions'; out.gaveStranger = true; }
        m.x = s.x + 1.5; m.z = s.z; m.y = g.height(m.x, m.z);
        out.theirs = {type: s.carryType, n: s.carry}; return out;
      }, [setup.stranger, enc.person]);
      if (prep.gaveStranger) ctx.assist('Trade: the neighbour carried nothing; the tour gave them 10 food to offer');
      let clicked = null;
      const ourType = prep.theirs.type === 'wood' ? 'stone' : 'wood';
      for (const k of [1, 0.8, 1.25, 0.6, 1.5, 2, 0.5, 3, 0.35, 4]) {
        const n = Math.max(1, Math.round(prep.theirs.n * k));
        await ctx.ev(([mid, type, n]) => { const m = window.__pt.unit(mid); m.carry = n; m.carryType = type; window.__engine.pushHud(); }, [enc.person, ourType, n]);
        await tradeRow.click(FORCE); await page.waitForTimeout(250);
        if ((await tradeRow.getAttribute('aria-expanded')) !== 'true') { await tradeRow.click(FORCE); await page.waitForTimeout(250); }
        const opt = dialog.getByRole('button', {name: /^Exchange your/}).first();
        if (await opt.count()) { clicked = n; await opt.click(FORCE); break; }
      }
      if (clicked === null) {
        const quiet = await dialog.locator('.fc-quiet, .fc-note').allTextContents();
        ctx.fail('blocked-flow', 'Trade: no fair bundle exchange was offered in the meeting', `Our villager stood 1.5 m away carrying ${ourType} in amounts from 0.35x to 4x their ${prep.theirs.n} ${prep.theirs.type}; the trade list never offered "Exchange your …". Dialog notes: ${quiet.join(' | ').slice(0, 600)}`);
        ctx.assist('Trade: our villager was given carried goods to offer');
      } else {
        ctx.assist(`Trade: our villager was given ${clicked} ${ourType} to offer`);
        await page.waitForTimeout(500);
        const after = await ctx.ev(([mid, sid]) => { const m = window.__pt.unit(mid), s = window.__pt.unit(sid); return {ours: {type: m.carryType, n: m.carry}, theirs: s ? {type: s.carryType, n: s.carry} : null}; }, [enc.person, setup.stranger]);
        const note = await dialog.locator('.fc-note').innerText().catch(() => '');
        ctx.note(`exchange result: ${JSON.stringify(after)} · "${note}"`);
        if (after.ours.type !== prep.theirs.type) ctx.fail('blocked-flow', 'Trade: confirming the bundle exchange did not swap the goods', `After clicking the exchange our villager carries ${after.ours.n} ${after.ours.type}. Dialog note: "${note}"`, after);
      }
      // Leave the meeting the way a player would.
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      if (await ctx.ev(() => !!window.__engine.game.state.encounter)) {
        const leave = page.locator('dialog[open] button.fc-row').last(); if (await leave.count()) await leave.click(FORCE).catch(() => {});
        await page.waitForTimeout(400);
        if (await ctx.ev(() => !!window.__engine.game.state.encounter)) ctx.fail('blocked-flow', 'Neighbour: the meeting could not be closed with Escape or the last ledger row', '');
      }
      ctx.current.screenshotOverride = ctx.screenshotLater;
    },
  },
  {
    id: 'first-person', title: 'First-person in and out', shot: false,
    steps: 'Focus the canvas, press Y to walk at eye level, then Escape to return.',
    async run(ctx) {
      const {page} = ctx;
      await ctx.focusHome();
      await page.evaluate(() => window.__engine.canvas.focus());
      await page.keyboard.press('KeyY'); await ctx.frames(3);
      let on = await ctx.ev(() => !!window.__engine.firstPerson.active);
      if (!on) {
        ctx.fail('blocked-flow', 'First person: pressing Y did not enter walking view', 'engine.firstPerson.active stayed false after KeyY with the canvas focused; trying the Walk button.');
        const walk = page.getByRole('button', {name: 'Walk'}).first();
        if (await walk.count()) { await walk.click(FORCE).catch(() => {}); await ctx.frames(3); on = await ctx.ev(() => !!window.__engine.firstPerson.active); }
      }
      if (!on) { ctx.fail('blocked-flow', 'First person: neither Y nor the Walk button entered walking view', ''); return; }
      const fp = await ctx.ev(() => ({cam: window.__engine.view.camera.position.toArray().map((v) => Math.round(v * 10) / 10), render: window.__pt.render()}));
      if (!fp.render.calls) ctx.fail('wrong-visual', 'First person: nothing is drawn in walking view', JSON.stringify(fp));
      // W for a moment, then out.
      await page.keyboard.down('KeyW'); await page.waitForTimeout(800); await page.keyboard.up('KeyW');
      await page.keyboard.press('Escape'); await page.waitForTimeout(1200);
      let off = await ctx.ev(() => !window.__engine.firstPerson.active);
      if (!off) { await page.keyboard.press('KeyY'); await page.waitForTimeout(1000); off = await ctx.ev(() => !window.__engine.firstPerson.active); if (off) ctx.fail('blocked-flow', 'First person: Escape does not leave walking view (Y does)', 'The on-screen hint says "Y or Esc to return".'); }
      if (!off) ctx.fail('blocked-flow', 'First person: cannot leave walking view with Escape or Y', '');
      ctx.note(`walking camera at ${JSON.stringify(fp.cam)}`);
    },
  },
  {
    id: 'tutorial', title: 'Tutorial start', shot: false,
    steps: 'Look for a way to start the tutorial in the HUD, Menu and Help; start it, check the hint card, press Next.',
    async run(ctx) {
      const {page} = ctx;
      const find = async () => page.getByRole('button', {name: /tutorial/i}).filter({hasNotText: /hide|skip/i}).first();
      let entry = await find(), where = 'hud';
      if (!(await entry.count())) { await openMenu(page); entry = await find(); where = 'menu'; }
      if (!(await entry.count())) { await closeOverlays(page); const help = page.getByRole('button', {name: 'Help', exact: true}).first(); if (await help.count()) { await help.click(FORCE).catch(() => {}); await page.waitForTimeout(600); } entry = await find(); where = 'help'; }
      if (await entry.count() && await entry.isVisible().catch(() => false)) { await entry.click(FORCE); ctx.note('tutorial entry found in ' + where); }
      else {
        ctx.fail('blocked-flow', 'Tutorial: there is no way to start the tutorial from the game', 'No button mentioning "tutorial" in the HUD, the Menu or Help. The only caller of startTutorial() is the welcome overlay in src/ui/GameApp.tsx, which is switched off (SHOW_WELCOME=false), so a player can never start the tutorial.');
        await ctx.ev(() => { const g = window.__engine.game, s = g.state, t = s.tribes[0], mine = s.buildings.filter((b) => b.team === 0 && b.hp > 0); const c = (types, built) => mine.filter((b) => types.includes(b.type) && (!built || b.build >= 1)).length; s.tutorial = {version: 1, step: 0, active: true, hints: true, startedAt: s.time, base: {shelter: c(['hut', 'house'], true), storage: c(['warehouse'], true), farm: c(['farm'], false), food: t.food, wood: t.wood}}; window.__engine.pushHud(); });
        ctx.assist('Tutorial: started by writing state.tutorial (same shape as startTutorial())');
      }
      await closeOverlays(page);
      const card = page.getByRole('status', {name: 'Tutorial'});
      await card.waitFor({timeout: 8000}).catch(() => {});
      if (!(await card.count())) { ctx.fail('wrong-visual', 'Tutorial: started, but the hint card is not shown', 'No role=status "Tutorial" section after starting.', await ctx.ev(() => window.__engine.game.state.tutorial)); return; }
      const t1 = await card.innerText();
      ctx.current.screenshotOverride = await ctx.shot('11a-tutorial');
      const m1 = /step (\d+) of (\d+)/i.exec(t1);
      await card.getByRole('button', {name: /^(Next|Skip step)$/}).click(FORCE);
      await page.waitForTimeout(800);
      const t2 = await card.innerText().catch(() => '');
      const m2 = /step (\d+) of (\d+)/i.exec(t2);
      ctx.note(`tutorial: "${t1.split('\n').slice(0, 2).join(' / ')}" -> "${t2.split('\n').slice(0, 2).join(' / ')}"`);
      if (!m1 || !m2 || Number(m2[1]) <= Number(m1[1])) ctx.fail('blocked-flow', 'Tutorial: Next does not advance the hint card', `Before: "${t1.slice(0, 120)}" After: "${t2.slice(0, 120)}"`);
      // Leave it hidden so it doesn't cover later screenshots.
      const hide = card.getByRole('button', {name: 'Hide hints'}); if (await hide.count()) await hide.click(FORCE).catch(() => {});
    },
  },
  {
    id: 'save-reload', title: 'Save, reload, continue',
    steps: 'Press Save in the Menu, reload the page, check the same village comes back, then let it run on.',
    async run(ctx) {
      const {page} = ctx;
      await ctx.ev(() => { window.__engine.game.state.paused = false; });
      await openMenu(page);
      const save = page.getByRole('button', {name: 'Save', exact: true}).first();
      let msg = '';
      if (await save.count() && await save.isVisible().catch(() => false)) {
        await save.click(FORCE);
        await page.waitForFunction(() => [...document.querySelectorAll('[role=status]')].some((n) => /saved|could not|failed|unavailable/i.test(n.textContent || '')), {}, {timeout: 20000}).catch(() => {});
        msg = (await page.locator('[role=status]').allTextContents()).filter((t) => /save/i.test(t)).join(' | ');
      } else {
        ctx.fail('blocked-flow', 'Save: no visible "Save" button in the Menu', 'The tour saved with engine.saveNow() instead.');
        msg = JSON.stringify(await ctx.ev(() => window.__engine.saveNow()));
      }
      ctx.note('save: ' + msg);
      if (/damaged|incompatible|could not|failed/i.test(msg)) {
        const diag = await ctx.ev(() => { const s = window.__engine.game.state, ok = ['deer', 'boar', 'goat', 'sheep', 'horse', 'cattle', 'donkey', 'ox', 'bird', 'wolf'], sp = {}; for (const c of s.wildlife || []) sp[c.species] = (sp[c.species] || 0) + 1; return {wildlifeSpecies: sp, unknownSpecies: Object.keys(sp).filter((k) => !ok.includes(k)), sheepVersion: s.sheepVersion, animalBehaviourVersion: s.animalBehaviourVersion, withCarcass: (s.wildlife || []).filter((c) => c.carcass).length, withFleece: (s.wildlife || []).filter((c) => c.fleece !== undefined).length, carcasses: (s.wildlife || []).filter((c) => c.carcass).slice(0, 12).map((c) => ({id: c.id, species: c.species, hp: c.hp, carcass: c.carcass, futureDeath: c.carcass.diedAt > s.time})), fleeces: (s.wildlife || []).filter((c) => c.fleece !== undefined).slice(0, 8).map((c) => ({species: c.species, fleece: c.fleece}))}; });
        ctx.fail('data-loss', 'Save: pressing Save reports the village as damaged and does not save it', `The Save button's status line says: "${msg}". The save validator (src/game/persistence.ts, SaveRejection) rejected the live village, so nothing was written and a reload brings back an older copy. Wildlife check from the page: ${JSON.stringify(diag)}.`, diag);
      }
      const before = await ctx.ev(() => { const g = window.__engine.game; return {seed: g.state.seed, time: g.state.time, buildings: window.__pt.mine().map((b) => b.id + ':' + b.type).sort(), people: window.__pt.people().length, boats: (g.state.boats || []).filter((b) => b.team === 0 && b.hp > 0).length, tutorial: !!g.state.tutorial}; });
      await closeOverlays(page);
      await page.reload({waitUntil: 'commit'});
      await page.waitForFunction(() => window.__engine?.game?.started && !window.__engine.game.awaitingStart, {}, {timeout: 120000});
      await page.evaluate(PAGE_HELPERS);
      await page.waitForTimeout(2500);
      const after = await ctx.ev(() => { const g = window.__engine.game; return {seed: g.state.seed, time: g.state.time, buildings: window.__pt.mine().map((b) => b.id + ':' + b.type).sort(), people: window.__pt.people().length, boats: (g.state.boats || []).filter((b) => b.team === 0 && b.hp > 0).length, tutorial: !!g.state.tutorial, paused: g.state.paused}; });
      const lostB = before.buildings.filter((b) => !after.buildings.includes(b));
      const facts = {before: {...before, buildings: before.buildings.length}, after: {...after, buildings: after.buildings.length}, lostBuildings: lostB};
      if (after.seed !== before.seed) ctx.fail('data-loss', 'Save/reload: a different world came back after reload', `Seed before ${before.seed}, after ${after.seed}.`, facts);
      else {
        if (after.time + 1 < before.time) ctx.fail('data-loss', 'Save/reload: the reloaded village is older than the save', `Saved at ${before.time.toFixed(1)} s, reloaded at ${after.time.toFixed(1)} s.`, facts);
        if (lostB.length) ctx.fail('data-loss', `Save/reload: ${lostB.length} building(s) missing after reload`, 'Missing: ' + lostB.slice(0, 20).join(', '), facts);
        if (after.boats < before.boats) ctx.fail('data-loss', 'Save/reload: boats missing after reload', `${before.boats} before, ${after.boats} after.`, facts);
        if (Math.abs(after.people - before.people) > 1) ctx.fail('data-loss', 'Save/reload: population changed across reload', `${before.people} before, ${after.people} after.`, facts);
        if (before.tutorial && !after.tutorial) ctx.fail('data-loss', 'Save/reload: tutorial progress lost on reload', '', facts);
      }
      ctx.note(`reload: ${JSON.stringify(facts.after)}`);
      // Continue: the village must keep running.
      const t0 = after.time;
      const r = await ctx.advance(60);
      if (r.advanced < 30) ctx.fail('blocked-flow', 'Continue: the reloaded village does not advance', `Only ${r.advanced.toFixed(1)} sim s in a 60 s run from ${t0.toFixed(1)} (stop ${r.done}).`, await ctx.facts());
      await ctx.focusHome();
    },
  },
  {
    id: 'years-top-speed', title: 'Top speed through several years',
    steps: 'Press the 8× speed button and run the village for several in-game years, checking for errors, an empty village, or a stalled clock.',
    async run(ctx) {
      const {page} = ctx;
      const fast = page.getByRole('button', {name: 'Eight times speed', exact: true}).or(page.getByRole('button', {name: '8×', exact: true})).first();
      if (await fast.count()) await ctx.press(fast).catch(() => {}); else ctx.note('no 8x speed button found');
      await page.waitForTimeout(500);
      const speed = await ctx.ev(() => window.__engine.game.state.speed);
      if (speed !== 8) { ctx.fail('blocked-flow', 'Top speed: the 8× button did not set speed 8', `state.speed is ${speed}.`); await ctx.ev(() => window.__engine.setSpeed(8)); ctx.assist('Top speed: engine.setSpeed(8)'); }
      const startYear = (await ctx.facts()).year, target = startYear + ctx.years;
      const yearly = [];
      const w0 = Date.now();
      while (Date.now() - w0 < ctx.wallMinutes * 60000) {
        const y = (await ctx.facts()).year;
        if (y >= target) break;
        const r = await ctx.advance(1e9, `pt.calendar().year>${y}`, {wallMs: Math.max(60000, ctx.wallMinutes * 60000 - (Date.now() - w0))});
        const f = await ctx.facts();
        yearly.push({...f, wallSeconds: Math.round((Date.now() - w0) / 1000), encounters: r.encounters, stop: r.done});
        console.error(`[tour]   year ${f.year} ${f.season}: ${f.people} people, food ${f.food}, wood ${f.wood}, ${f.buildings.split(',').length} buildings (${yearly.at(-1).wallSeconds}s)`);
        await ctx.focusHome(70);
        if (r.done === 'sim-error' || r.done === 'ended' || r.done === 'stuck') break;
        if (!f.people) break;
        if (r.done !== 'until') break;
      }
      const f = await ctx.facts();
      ctx.current.yearly = yearly;
      ctx.note(`reached year ${f.year} (${f.season}) from year ${startYear}; ${f.people} people`);
      if (!f.people) ctx.fail('blocked-flow', 'Years: the village died out at top speed', `No living people by year ${f.year} ${f.season}.`, {yearly});
      if (f.ended) ctx.fail('blocked-flow', 'Years: the game ended during the long run', `state.ended = ${JSON.stringify(f.ended)}.`, {yearly});
      if (f.year < target && f.people && !f.ended) ctx.fail('blocked-flow', `Years: only reached year ${f.year} of ${target} within the wall budget`, `Wall budget ${ctx.wallMinutes} min. Last stop reason: ${yearly.at(-1)?.stop}.`, {yearly});
      const render = await ctx.ev(() => window.__pt.render());
      if (!render.calls || render.contextLost) ctx.fail('wrong-visual', 'Years: the scene stopped rendering after the long run', JSON.stringify(render));
    },
  },
];
