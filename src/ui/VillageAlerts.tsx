import { useMemo } from 'react';
import type { Engine } from '../game/engine';
import { SURVIVAL_RULES } from '../game/survivalNeeds';
import { exposedHarvestUnits } from '../game/production';
import { foodAlerts } from '../game/foodGuard';
import { harvestBacklogAlert } from '../game/cerealProcessing';
import { penWelfareWarnings } from '../game/penWelfare';
import { workToolAlerts } from './WorkToolControls';
import { measureVillageWorkload } from '../game/villageWorkload';

export function VillageAlerts({ engine }: { engine: Engine }) {
  const game = engine.game;
  const refreshWindow = Math.floor(performance.now() / 2000);
  const workload = useMemo(
    () => measureVillageWorkload(game).workloadPercent,
    [game, game.state, game.world, refreshWindow],
  );
  let starving = 0, thirsty = 0, freezing = 0, fullCache = 0;
  for (const resident of game.state.units) {
    if (resident.team !== 0 || resident.hp <= 0) continue;
    if (resident.workReason?.includes('cache full')) fullCache++;
    if ((resident.hunger ?? 0) >= 60) starving++;
    if ((resident.thirstSeconds ?? 0) >= SURVIVAL_RULES.thirstGraceSeconds) thirsty++;
    if ((resident.coldSeconds ?? 0) >= SURVIVAL_RULES.coldGraceSeconds) freezing++;
  }
  const harvest=harvestBacklogAlert(game);
  const exposed=harvest?0:exposedHarvestUnits(game,0);
  const warnings = [
    starving > 0 && `${starving} starving`,
    thirsty > 0 && `${thirsty} dangerously thirsty`,
    freezing > 0 && `${freezing} freezing`,
    fullCache>0 && `${fullCache} blocked by full material stores`,
    exposed>=8 && `${Math.floor(exposed)} harvest units exposed to spoilage`,
    ...foodAlerts(game),
    ...workToolAlerts(game),
    ...penWelfareWarnings(game).map(w=>w.text),
    harvest,
    workload !== null && workload > 100 && `Work backlog · ${Math.ceil(workload)}% of capacity`,
  ].filter(Boolean);
  return warnings.length > 0
    ? <div className="hud-toast village-alert" role="status">{warnings.join(' · ')}</div>
    : null;
}
