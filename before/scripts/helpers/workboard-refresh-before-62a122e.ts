/** Frozen reference for the camp-lookup optimization: the settlement refresh as it stands, except that each stone re-reads
 * g.campOf(team) instead of one lookup per society (the pre-62a122e shape). Test oracle only. When refresh gains new
 * task rules, mirror them here; the test then proves the optimization alone changes nothing but the lookup count. */
import type {Game} from '../../src/game/sim';
import {WorkBoard,reserveSeconds,calendar,farmAvailable,FISH_COOKING_SITES,FISH_BACKLOG_PER_SITE,AUTO_TRESPASS_PENALTY,WOOD_ANCHOR_MIN_RESERVE,RAW_FISH_PRIORITY,nearestOutcrop,STONE_SUPPLY_RULES} from '../../src/game/settlement';
import type {Building,ResourceNode,Critter,ResKind} from '../../src/game/types';
import {constructionPriority,CONSTRUCTION_QUEUE_RULES} from '../../src/game/constructionQueue';
import {expansionCost,plotArea,fieldCrewSlots} from '../../src/game/plots';
import {constructionDemand} from '../../src/game/construction';
import {fishingGrounds} from '../../src/game/fishing';
import {quarryAvailable} from '../../src/game/mining';
import {preservationAvailable,} from '../../src/game/pantry';
import {huntable,huntTargetBlocked} from '../../src/game/hunting';
import {rawMeatSaturated} from '../../src/game/production';
import {treeSlotsFor} from '../../src/game/workAllocation';
import {outlookFoodUrgency} from '../../src/game/foodPlan';
import {housingFundingIssue,housingOwnerCanContinue} from '../../src/game/housing';
import {DOCK_R,QUARRY_R} from '../../src/game/constants';
type Node=Building|ResourceNode|Critter;
type Task={node:Node;kind:'build'|ResKind;slots:number;priority:number};
export function refreshBefore(this:WorkBoard,g:Game) {
    if (g.state.time < this.next && this.obstructionWorld === g.world && this.obstructionState === g.state) return;
    this.next = g.state.time + 1;
    this.tasks.clear();
    this.refreshObstructions(g);
    for (const t of g.state.tribes) {
      if (!t.alive || t.id === 3) continue;
      const list: Task[] = [], reserve=reserveSeconds(g,t.id),phase=calendar(g).phase,
        outlookUrgency=outlookFoodUrgency(g,t.id), // BF2: the player's Auto work fills winter stores from summer on (null otherwise)
        foodUrgency = Math.max(reserve<90 ? 320 : reserve < 240 ? 180 : 80, outlookUrgency??0);
      const buildings = g.state.buildings.filter((b) => b.team === t.id && b.hp > 0);
      // The player's residents can only eat fresh fish once it is cooked, smoked or dried; raw it is a 10% emergency
      // ration that makes people ill. Without such a site, or with more fish waiting than its cooks can keep up with,
      // fishing is a last resort, not the autumn food plan (BF1).
      const cookSites=t.id===0?buildings.filter(b=>FISH_COOKING_SITES.includes(b.type)&&g.finished(b)).length:0;
      const fishCookable=t.id!==0||cookSites>0&&(t.foodLots?.fish??0)<FISH_BACKLOG_PER_SITE*cookSites;
      const needed=new Set((["wood","stone","copper","iron"] as ResKind[]).filter(k=>constructionDemand(g,t.id,k)));
      // Gathering inside a non-allied neighbour's claim raises its grievance (tickInfluence) until it goes to war; the tour's
      // Auto-work village did that in year 0 against a camp 100 m away. Auto work prefers ground outside such claims (BF1).
      const claimants=t.id===0?g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive&&!r.ally):[];
      const trespass=(node:Node)=>claimants.some(r=>g.influenceAt(node.x,node.z,r.id)>0);
      const add = (node: Node, kind: Task["kind"], slots: number, priority: number) => {
        if(!this.blockedResource(node))list.push({ node, kind, slots, priority:priority+(needed.has(kind as ResKind)?90:0)-(claimants.length&&!("type" in node&&(node as Building).team===t.id)&&trespass(node)?AUTO_TRESPASS_PENALTY:0) });
      };
      const nearby = (n: Node, type: string, r: number) =>
        buildings.some(
          (b) => b.type === type && g.finished(b) && Math.hypot(b.x - n.x, b.z - n.z) < r,
        );
      for (const b of buildings) {
        if(b.renovation){const p=b.renovation;if(!b.planPaused&&housingOwnerCanContinue(p,b.team)&&(p.paid||!housingFundingIssue(g,b.team,p.quote)))add(b,'build',1,235+(constructionPriority(b)-1)*CONSTRUCTION_QUEUE_RULES.automaticPriorityDelta);continue;}
        if(b.plannedCost)continue;
        if(b.expansion&&(b.expansion.paid||g.canAfford(b.team,expansionCost(b,b.expansion))))add(b,"build",2,235+(constructionPriority(b)-1)*CONSTRUCTION_QUEUE_RULES.automaticPriorityDelta);
        if (!g.finished(b)) {
          add(b, "build", 2, (reserve < 90 ? 120 : 235)+(constructionPriority(b)-1)*CONSTRUCTION_QUEUE_RULES.automaticPriorityDelta);
          continue;
        }
        if (b.type === "farm" && farmAvailable(g, b))
          add(b, "food", fieldCrewSlots(b), phase === 2 ? 500 : reserve<90 ? 100 : phase===0&&b.crop?.planted===0?430:300);
        if (b.type === "dock" && fishingGrounds(g,b).length) add(b, "food", 2, fishCookable?foodUrgency+65:RAW_FISH_PRIORITY);
        if(b.type==="quarry"&&quarryAvailable(g,b))add(b,"stone",2,Math.max(25,100-t.stone*.35));
        if (preservationAvailable(g, b)) add(b, "food", 1, phase === 2 ? 105 : 85);
      }
      for(const n of g.state.fish)if(n.amount>=1&&!nearby(n,"dock",DOCK_R))add(n,"food",1,fishCookable?foodUrgency-20:RAW_FISH_PRIORITY);
      for (const n of g.state.forage) if (n.amount > 0) add(n, "food", 2, foodUrgency+(n.cropCandidate&&!t.cultivated?.length?35:0));
      const woodPriority=Math.max(15,95-t.wood*.35);
      // BT1-7: a site blocked on wood sat idle for minutes while foragers (180/320) outranked every tree (<=185). While food holds for
      // at least a minute, the tree nearest the camp gets one worker slot above food; the rest of the village keeps eating.
      let woodAnchor:Node|null=null;
      if(needed.has("wood")&&reserve>=WOOD_ANCHOR_MIN_RESERVE&&reserve<240){
        const cp=g.campOf(t.id);let best=Infinity;
        for(const n of g.state.trees)if(n.amount>0&&!this.blockedResource(n)&&!trespass(n)){const d=Math.hypot(n.x-cp.x,n.z-cp.z);if(d<best){best=d;woodAnchor=n;}}
      }
      for (const n of g.state.trees)
        if (n.amount > 0)
          add(n, "wood", n===woodAnchor?1:treeSlotsFor(n as ResourceNode), n===woodAnchor?foodUrgency+25:t.id === 0 && g.chopMarks.has(n.id) ? 140 : woodPriority);
      const stonePriority=Math.max(10,65-t.stone*.4);
      let workedStone=false;
      for (const n of g.state.stones)
        if (
          n.amount > 0 &&
          (g.cornerstoneAt(n.x, n.z, t.id) || nearby(n, "quarry", QUARRY_R) ||
            Math.hypot(n.x - g.campOf(t.id).x, n.z - g.campOf(t.id).z) < 28)
        ){
          add(n, "stone", 2, stonePriority);workedStone=true;}
      // BT3-10: a site blocked on stone with no worked outcrop sat 1000+ s. With Auto work on, the nearest explored outcrop in
      // reach takes two miners until a quarry stands (planPlayerQuarry lays one out); the rest of the village keeps working.
      if(t.id===0&&!workedStone&&needed.has("stone")&&g.state.autoWorkEnabled!==false&&reserve>=WOOD_ANCHOR_MIN_RESERVE){
        const far=nearestOutcrop(g,0,STONE_SUPPLY_RULES.anchorRange,trespass);
        if(far)add(far.node,"stone",2,stonePriority);
      }
      if (t.age >= 1 || t.id===0)
        for (const n of g.state.copper) if (n.amount > 0) add(n, "copper", 2, 45 - t.copper * 0.25);
      if (t.age >= 2)
        for (const n of g.state.iron) if (n.amount > 0) add(n, "iron", 2, 40 - t.iron * 0.25);
      for (const n of g.state.wildlife)
        if (huntable(g,n,t.id)&&!rawMeatSaturated(g,t.id)&&!huntTargetBlocked(g,n.id)) add(n, "food", n.hp<=0?2:1, foodUrgency + (n.hp<=0?100:phase===3?35:-10));
      this.tasks.set(t.id, list);
    }
  }
