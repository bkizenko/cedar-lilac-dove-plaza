// Disposable replay only. Continue observing after a loan episode ends.
// An unloading attempt alone never counts as a receipt.
export function traceDefenseCargo(g, episodes, emit) {
  const s = g.state,
    last = new Map();
  const tracked = (id) => episodes.some((row) => row.actor === id);
  const oldDelivery = g.onProductionDelivery;
  g.onProductionDelivery = function (delivery) {
    const borrower = tracked(delivery.carrierId);
    if (borrower || (delivery.team === 0 && Object.keys(delivery.readyFood).length))
      emit({
        cargoWatch: delivery.carrierId,
        at: delivery.deliveredAt,
        event: 'production',
        borrower,
        delivery,
      });
    return oldDelivery?.call(this, delivery);
  };
  const oldGather = g.observeGatheredLoad,
    oldUnload = g.observeUnloading;
  const record = (u, event, details) => emit({ cargoWatch: u.id, at: s.time, event, ...details });
  g.observeGatheredLoad = function (u, resource, amount, source) {
    if (tracked(u.id)) record(u, 'gather', { resource, amount, source, total: u.carry });
    return oldGather?.apply(this, arguments);
  };
  g.observeUnloading = function (u, drop) {
    if (tracked(u.id)) record(u, 'unload', { store: drop.id, resource: u.carryType, amount: u.carry });
    return oldUnload?.apply(this, arguments);
  };
  let next = s.simulationEvents?.nextSequence ?? 1;
  function observe() {
    const log = s.simulationEvents;
    if (log && log.nextSequence > next) {
      for (const e of log.recent) {
        if (e.sequence < next || e.kind !== 'cargo_delivered' || !tracked(e.actorId)) continue;
        emit({
          cargoWatch: e.actorId,
          at: e.timeSeconds,
          event: 'receipt',
          store: e.storeId,
          resource: e.resource,
          amount: e.amount,
        });
      }
      next = log.nextSequence;
    }
    for (const u of s.units) {
      if (!tracked(u.id)) continue;
      const state = {
        job: u.job,
        lock: !!u.jobLock,
        order: u.order,
        target: u.target?.id,
        node: u.node?.id,
        armed: !!u.militia,
        hunt: !!u.autoDefenseHunt,
        alarm: !!u.emergency,
        returning: !!u.demobilizing,
        project: u.productionProjectId,
        resource: u.carryType,
        amount: u.carry,
        items: u.itemCargo && { ...u.itemCargo },
        foodRole: u.foodRole,
      };
      const key = JSON.stringify(state),
        prior = last.get(u.id);
      if (prior?.key === key && s.time - prior.at < 30) continue;
      last.set(u.id, { at: s.time, key });
      record(u, 'work', { ...state, x: u.x, z: u.z, reason: u.workReason, stuck: u.stuckT });
    }
  }
  return {
    observe,
    finish() {
      g.onProductionDelivery = oldDelivery;
      g.observeGatheredLoad = oldGather;
      g.observeUnloading = oldUnload;
    },
  };
}
