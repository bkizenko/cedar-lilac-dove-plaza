// Disposable replays only. Follow the original batch even when a new call
// correctly ends the uninterrupted-work measurement.
import { HOSTILITY } from '../src/game/societyRelations.ts';

export function traceInterruption(g, emit, visitorId, projectId) {
  const s = g.state;
  const previousHostility = HOSTILITY.seen,
    previousDamage = g.applyCombatDamage;
  const ownDamage = Object.hasOwn(g, 'applyCombatDamage');
  const previousDelivery = g.onProductionDelivery;
  const visitor = s.units.find((u) => u.id === visitorId);
  const team = visitor?.team;
  const pair = (a, b) => team !== undefined && ((a === 0 && b === team) || (b === 0 && a === team));
  const entity = (u) =>
    u && {
      id: u.id,
      team: u.team,
      type: u.type,
      x: u.x,
      z: u.z,
      hp: u.hp,
      order: u.order,
      target: u.target?.id,
      mission: u.visit?.phase,
      carry: u.carry,
      resource: u.carryType,
      alarm: !!u.emergency,
      militia: u.militia,
      reason: u.workReason,
    };
  const frames = () =>
    new Error().stack
      ?.split('\n')
      .slice(2, 8)
      .map((line) =>
        line
          .trim()
          .split(' (')[0]
          .replace(/file:.*\//, ''),
      );
  const report = (event, details) => emit({ event, at: s.time, ...details });
  HOSTILITY.seen = (a, b) => {
    if (pair(a, b)) report('hostility', { from: a, to: b, visitor: entity(visitor), frames: frames() });
    previousHostility?.(a, b);
  };
  g.applyCombatDamage = function (...args) {
    const [side, target, , sourceId] = args;
    if (!target || !pair(side, target.team)) return previousDamage.apply(this, args);
    const before = entity(target),
      source = entity(s.units.find((u) => u.id === sourceId) ?? s.buildings.find((b) => b.id === sourceId));
    const result = previousDamage.apply(this, args);
    if (target.hp < before.hp)
      report('hit', { side, sourceId, source, before, hp: target.hp, frames: frames() });
    return result;
  };
  g.onProductionDelivery = function (delivery) {
    if (delivery.projectId === projectId) report('batch-delivered', { delivery });
    return previousDelivery?.call(this, delivery);
  };
  let lastVisit, lastWork;
  function observe() {
    if (visitor) {
      const hostile = g.isFoe(0, team);
      const targeting = s.units.filter((u) => u.team === 0 && u.hp > 0 && u.target === visitor);
      const key = [
        hostile,
        visitor.visit?.phase,
        visitor.order,
        visitor.target?.id,
        !!visitor.emergency,
        visitor.militia,
        visitor.carryType,
        visitor.hp > 0,
        ...targeting.map((u) => u.id),
      ].join('/');
      if (key !== lastVisit) {
        lastVisit = key;
        report('visitor', {
          hostile,
          actor: entity(visitor),
          target: entity(visitor.target),
          targeting: targeting.map((u) => u.id),
        });
      }
    }
    const p = s.production?.projects.find((p) => p.id === projectId);
    const u = p && s.units.find((a) => a.id === p.actorId);
    const key = [p?.phase, p?.actorId, u?.order, !!u?.emergency, !!u?.demobilizing, !!u?.militia].join('/');
    if (key !== lastWork) {
      lastWork = key;
      report('batch', {
        projectId,
        recipe: p?.recipe,
        workplace: p?.workplace,
        phase: p?.phase,
        progress: p?.progress,
        actor: entity(u),
        returning: !!u?.demobilizing,
      });
    }
  }
  return {
    observe,
    finish() {
      if (previousHostility) HOSTILITY.seen = previousHostility;
      else delete HOSTILITY.seen;
      if (ownDamage) g.applyCombatDamage = previousDamage;
      else delete g.applyCombatDamage;
      g.onProductionDelivery = previousDelivery;
    },
  };
}
