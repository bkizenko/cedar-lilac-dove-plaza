import {lightingOf,setTorches,lightingStatus} from '../game/lighting';
import {ExpeditionPanel} from "./ExpeditionPanel";
import {MigrantTradePanel} from "./MigrantTradePanel";
import {focusModeOf,setFocusMode,type FocusMode} from '../game/focusModes';
import {foodGuardLabel,invalidateFoodGuard} from '@/game/foodGuard';
import {SocietyIdentityEditor} from './SocietyIdentityEditor';
import {SocietyFlag} from './SocietyFlag';
import {communityResidency} from '@/game/communities';
import {PrestigeReadout} from './PrestigeReadout';
import type {HudSnapshot} from '@/game/types';
import {SeasonLedger} from './SeasonReport';
import {readyFoodStock} from './FoodStoreReadout';
import {knownDiplomaticRelation} from '@/game/diplomaticKnowledge';
import {NeedsPanel} from './NeedsPanel';
import {sendCaptiveEscort} from '@/game/caravans';
import {captiveGuardCoverage,captivityDescription,repatriateCaptive} from '@/game/captivity';
import {buildingCost} from "@/game/construction";
import {PEACE_TERMS,peaceTerms,peaceDescription,peaceIssue,rejectPeace,releasePuppet,freePeople} from '@/game/peace';
import {fieldProductionReport,fieldProductionSummary} from "@/game/productionReport";
import {planStatus,planMissing} from "@/game/construction";
import {workdayAt,solarTimeLabel} from "@/game/daylight";
import {FARM_TOOLS,farmToolCondition,resumeFarmToolWork} from "@/game/farmTools";
import {HAULAGE,resumeHaulageWork} from "@/game/haulage";
import {villageAppeal,foodAttention,arrivalBlocker} from "@/game/migration";
import {resumeWeaponWork,WEAPONS,combatPractice} from "@/game/warfare";
import { personName, predisposition } from "@/game/people";
import { DISCOVERIES } from "@/game/discovery";
import { AGES, AGE_CHOICES, BUILDINGS } from "@/game/constants";
import { ageChoiceFor } from "@/game/ageBenefits";
import {orderField} from './FieldOrders';
import {CROPS,CROP_NAMES,CROP_TRIAL_RULES,trialSamples,cropTrialWorkplace} from "@/game/cultivation";
import { foodSpoilage, winterOutlook, storehouses, foodInventory, FOOD_KINDS } from "@/game/pantry";
import { habitatAt, soilQuality, climateAt } from "@/game/ecology";
import { TradeProposal } from "./TradeProposal";
import { knownSettlement } from "@/game/barter";
import { activeCampaign, answerInvasionDemand } from "@/game/rivalInvasion";
import { useEffect, useRef, useState } from "react";
import type { EngineDispatchCommand } from "@/game/engineDispatch";
import {openLedgerPause} from "./ledgerPause";
import type { Engine } from "@/game/engine";
import { yearSecondsOf, yearScaleOf, LIFE_YEAR_SECONDS } from "@/game/calendarPacing";
import {
  calendar,
  reserveSeconds,
  foodDemand,
  isDependent,
} from "@/game/settlement";
export function SettlementLedger({ engine, hud }: { engine: Engine | null;hud?:Pick<HudSnapshot,'prestigeBreakdown'|'prestigeRivals'> }) {
  const ref = useRef<HTMLDialogElement>(null), open = !!engine?.keyboard.ledger;
  const [cropIssue,setCropIssue]=useState(''),[cropBusy,setCropBusy]=useState(false);
  const cropPending=useRef(false);
  const epoch=engine?.sessionEpoch;
  useEffect(() => {
    if (!engine || !open) return;
    setCropIssue('');
    return openLedgerPause(engine,ref.current);
  }, [engine, open, epoch]);
  // The ledger is mounted in GameApp on every HUD tick. Closed means no world
  // reads, report generation, or hidden per-resident/field React subtrees.
  if (!open || !engine || !engine.game.started) return null;
  const g = engine.game,
    s = g.state,
    t = g.tribe(0);
  if (!t) return null;
  const workday=workdayAt(s.time,g.dayPhase()*24,yearSecondsOf(s));
  const home = g.campOf(0);
  const habitat = habitatAt(g, home.x, home.z);
  const climate=climateAt(g,home.x,home.z),foods=foodInventory(t);
  const cal = calendar(g),
    people = s.units.filter((u) => u.team === 0 && u.hp > 0),
    farms = s.buildings.filter((b) => b.team === 0 && b.type === "farm" && g.finished(b));
  const winter = winterOutlook(g);
  const guards=captiveGuardCoverage(g);
  const stores = storehouses(g, 0);
  const dependents = people.filter((u) => isDependent(g, u)).length;
  const foodWorkers = people.filter((u) => u.job === "food" && u.order === "gather").length;
  const militia=people.filter(u=>u.militia),standingDown=militia.filter(u=>u.demobilizing).length;
  const projects=s.buildings.filter(b=>b.team===0&&b.hp>0&&!g.finished(b));
  const knownCrops = t.cultivated || [];
  const trial = t.cropTrial;
  const trialPlace=cropTrialWorkplace(g,0)?.kind==='camp'?'camp seed patch':'hearth';
  const trialWorkers=trial?people.filter(u=>u.studyCrop===trial.kind):[],trialWorker=trialWorkers[0];
  const readyCrop = CROPS.find(kind => !knownCrops.includes(kind) && (t.cropSamples?.[kind] || 0) >= trialSamples(g,0));
  const sampleCrop = [...CROPS].sort((a,b) => (t.cropSamples?.[b] || 0) - (t.cropSamples?.[a] || 0))[0];
  const residence=communityResidency(g,0);
  const close = () => {
    engine.keyboard.ledger = false;
    engine.pushHud();
  };
  const cropOrder=async(command:Extract<EngineDispatchCommand,{kind:'crop-trial'|'seek-crop-samples'}>)=>{
    if(cropPending.current)return;
    cropPending.current=true;setCropBusy(true);setCropIssue('');
    const session=engine.sessionEpoch,game=engine.game;
    const current=()=>engine.game===game&&engine.sessionEpoch===session&&engine.keyboard.ledger;
    try{
      const result=await engine.dispatch(command,undefined,{notice:false});
      if(!current())return;
      if(result.accepted)close();else setCropIssue(result.reason);
    }catch(error){if(current())setCropIssue(error instanceof Error?error.message:'Order could not be sent');}
    finally{cropPending.current=false;setCropBusy(false);}
  };
  const startTrial=(kind:typeof CROPS[number])=>void cropOrder({kind:'crop-trial',crop:kind});
  return (
    <dialog ref={ref} className="play-guide settlement-ledger" onCancel={close}>
      <SocietyIdentityEditor engine={engine}/>
      <h2 className="font-display text-2xl text-bronze-bright">The village ledger</h2>
      <p title={habitat.advice}><strong>{habitat.name}</strong></p>
      <p className="mt-2">
        Year {cal.year + 1} · {cal.month} ({cal.name}) · {Math.ceil(cal.remaining / 60)}m left in season
      </p>
      <div className="ledger-grid">
        {open&&<><NeedsPanel engine={engine} expanded/><SeasonLedger game={g}/></>}
        {residence&&residence.rows.length>0&&<section aria-label="Settlements">
          <h3>Settlements</h3>
          <ul className="space-y-1">{residence.rows.map(row=><li key={row.id} className="flex items-center justify-between gap-2">
            <span>{row.name} · {row.residents} {row.residents===1?'resident':'residents'}</span>
            <button type="button" onClick={()=>{close();engine.focusMinimap(row.x,row.z);}}>Show on map</button>
          </li>)}</ul>
          {residence.unassigned>0&&<p>{residence.unassigned} without a completed hall assigned</p>}
        </section>}
        {open&&<PrestigeReadout view={hud?.prestigeBreakdown} rivals={hud?.prestigeRivals} yearSeconds={yearSecondsOf(s)}/>}
        <section>
          <h3>Food security</h3>
          {militia.length>0&&<div role="status">
            <p>{militia.length} armed{standingDown>0&&` · ${standingDown} standing down`}</p>
            <button className="my-2 min-h-12 w-full rounded-md border border-bronze/30 bg-ink-soft px-3 py-2 text-left" onClick={()=>engine.standDown()}>Return militia to food and work</button>
          </div>}
          <strong>
            {Math.floor(readyFoodStock({food:t.food,foodLots:foods}))} ready · {Math.floor(t.food)} stored · {g.stockCap(0)} cap
          </strong>
          <h4 className="mt-3 font-display text-bronze-bright">{knownCrops.length ? "Farming" : "Start farming"}</h4>
          <ol className="list-decimal pl-5">
            <li>Gather wild grain, pulses or tubers and bring home 8 food for 4 samples.
              {!knownCrops.length && !trial && <> {Math.floor(t.cropSamples?.[sampleCrop] || 0)}/4 {sampleCrop} samples at home.</>}</li>
            <li>Test cultivation at the {trialPlace}: 4 samples, no logs or food cost. One adult works for 30–45 seconds; Auto work can assign one when enabled.
              {trial && <> {trial.kind} trial: {Math.floor(100*trial.progress/trial.duration)}% complete.</>}
              {!trial && knownCrops.length>0 && <> Learned: {knownCrops.join(", ")}.</>}</li>
            <li>Mark a field for 4 seed baskets. Greener ground in the placement preview means richer soil; keep it on dry land.</li>
          </ol>
          {trial ? (
            <>
              <button className="min-h-11" disabled={cropBusy||trialWorkers.length>=CROP_TRIAL_RULES.maximumPeople} title={`Additional adults contribute 45% and 25% work after reaching the ${trialPlace}; samples are paid once.`} onClick={()=>startTrial(trial.kind)}>
                {trialWorker ? `Add hands · ${trialWorkers.length}/${CROP_TRIAL_RULES.maximumPeople}` : "Resume cultivation trial"}
              </button>
              <p>{trialWorker ? "Close the ledger to let work continue. Saved trials keep their existing progress and work time." : "The paid trial is paused. Resume with an available adult; materials are not charged again."}</p>
            </>
          ) : knownCrops.length ? (
            <button className="min-h-11" onClick={()=>{close();engine.setPlacing("farm");}}>
              Place {farms.length ? "another field" : "your first field"} · 4 seed baskets
            </button>
          ) : readyCrop ? (
            <button className="min-h-11" disabled={cropBusy} onClick={()=>startTrial(readyCrop)}>
              Test {readyCrop} cultivation · 4 samples
            </button>
          ) : (
            <button className="min-h-11" disabled={cropBusy} onClick={()=>void cropOrder({kind:"seek-crop-samples"})}>Find and gather crop seeds</button>
          )}
          {cropIssue&&<p role="alert">{cropIssue}</p>}
          <p>{Math.round(reserveSeconds(g) / 60)}m of food · {(foodSpoilage(g) * 60).toFixed(1)}/m spoils</p>
          {t.food>g.stockCap(0)&&<button onClick={()=>{close();engine.setPlacing("warehouse");}}>Plan a storehouse · protects {Math.round(200*yearScaleOf(s))} more food</button>}
          {farms.length>0&&<details><summary>Field output & seasonal work</summary>
            {farms.map((b,i)=><p key={b.id}>Field {i+1}: {fieldProductionSummary(g,b)}.</p>)}
            <p>Estimates exclude walking, rest and later weather changes. Tools reduce work time; they do not create extra harvest. Food enters stores only when carried home.</p>
          </details>}
          <p title="Craft spears or bows, arm adults near stores, then Hunt. Meat must be butchered and carried home.">Hunting: spears or bows</p>
          <p>{FOOD_KINDS.filter(k=>foods[k]>=1).map(k=>`${Math.floor(foods[k])} ${k}`).join(" · ") || "No food reserves"}</p>
          <p title="Fresh fish and berries spoil fastest; cool, dry weather keeps food longer.">{Math.round(climate.temperature)}°C · {Math.round(climate.humidity*100)}% humid · {Math.ceil(Math.max(0,t.food-g.stockCap(0)))} outdoors</p>
          <p><strong>{cal.phase === 3 ? "Remaining winter" : "Full winter"}: about {winter.needed} food needed.</strong>{" "}
            {winter.shortage ? `${winter.shortage} more than current stores.` : "Current stores cover this estimate."}
          </p>
          {winter.capacityShortfall > 0 && <p>Storage {winter.capacityShortfall} short</p>}
                    {stores.map(b => <p key={b.id}>Storehouse care {Math.round((b.storeCare || 0) * 100)}%</p>)}
          <p>
            {(foodDemand(g) * 60).toFixed(1)} food consumed per minute · {foodWorkers}/
            {people.length} people currently doing food work
          </p>
          <p>{people.length - dependents} adults · {dependents} dependents</p>
          {s.agePicks.length > 0 ? (
            <p>
              Paths kept:{" "}
              {s.agePicks.map((p, i) => (i<AGE_CHOICES.length?ageChoiceFor(s,i)[p].name:undefined)).filter(Boolean).join(" · ")}
            </p>
          ) : null}
          <details>
            <summary>How food and harvests work</summary>{" "}
            <p>
              Fields need spring sowing and summer tending. Harvest must be carried into storage in
              autumn; uncollected crops are lost in winter. One worker can maintain each storehouse, using one timber per eight seconds of preparation. Urgent gathering takes priority. Storehouses increase capacity and reduce
              spoilage. Food may remain outdoors, with faster decay in warm, humid weather. Wild food does not regrow
              in winter, and gathering what remains is slower.
            </p>
          </details>
        </section>
        <section>
          <h3>Work priorities</h3>
          <label>
            Village priority{" "}
            <select
              value={s.laborPolicy || "balanced"}
              onChange={(e) => {
                g.setLaborPriority(e.target.value as NonNullable<typeof s.laborPolicy>);
                engine.pushHud();
              }}
            >
              <option value="balanced">Balanced work</option>
              <option value="food">Food first · Emergency meals</option>
              <option value="build">Finish construction</option>
              <option value="wood">Gather timber</option>
              <option value="stone">Gather stone</option>
              <option value="hunt">Find and hunt herds</option>
              <option value="explore">Explore and make contact</option>
              <option value="trade">Develop trade connections</option>
            </select>
          </label>
          <label className="block">
            <input type="checkbox" checked={!!lightingOf(g)?.on} onChange={(e)=>{setTorches(g,e.target.checked);engine.pushHud();}}/>{" "}
            Night torches on posts and gates <span title="Burns logs, then charcoal from Bronze, then oil when stored">({lightingStatus(g)})</span>
          </label>
          <label>
            Town focus{" "}
            <select value={focusModeOf(g)} onChange={(e)=>{setFocusMode(g,e.target.value as FocusMode);engine.pushHud();}} title="Biases only free adults; your direct orders always win">
              <option value="none">Normal</option>
              <option value="craft">Crafting: finish and make equipment</option>
              {s.settlements&&<option value="expansion">Expansion · Found chartered towns</option>}
              <option value="war">War footing: arms, drill, watch</option>
            </select>
          </label>
          <label className="block"><input type="checkbox" checked={s.starvationAlarm!==false} onChange={e=>{s.starvationAlarm=e.target.checked;invalidateFoodGuard(g);engine.pushHud();}}/> Automatic starvation alarm</label>
          {foodGuardLabel(g)&&<p role="status">{foodGuardLabel(g)}</p>}
          <p>
            Changing priority reassigns village workers, including paused crafters and recalled residents.
            Carriers deliver first; returning explorers join on arrival. Active crafting, study, delegations,
            settlement journeys and armed guards keep their orders.
          </p>
          {s.laborPolicy==="trade" && <p>Staff your approved routes first and send one trader to refresh old offers. At least three adults and six minutes of food reserves are kept at home. Choose purchases in a known community’s trade panel.</p>}
          <label><input type="checkbox" checked={!!s.nightWork} onChange={e=>{s.nightWork=e.target.checked;engine.pushHud();}}/> Work through the night</label>
          <p>Adult workday: {solarTimeLabel(workday.start)}–{solarTimeLabel(workday.end)} · about {workday.hours.toFixed(1)} hours. Summer allows up to 18 hours, winter 16; lamplight extends natural daylight. Ordinary rain permits work. Storms require shelter; urgent food and loaded deliveries can continue beyond the usual workday. Exhausted workers recover before resuming.</p>
          <label>
            Village growth{" "}
            <select
              value={s.growthPolicy || "welcome"}
              onChange={(e) => {
                g.setGrowthPolicy(e.target.value as NonNullable<typeof s.growthPolicy>);
                engine.pushHud();
              }}
            >
              <option value="stable">Consolidate the village</option>
              <option value="welcome">Welcome settlers when reserves allow</option>
              <option value="eager">Enthusiastically welcome settlers</option>
              <option value="open">Actively invite settlers</option>
            </select>
          </label>
          <p>
            Births require spare housing, eight minutes of reserves and adults to support children.
            Enthusiastic welcomes need 90 seconds of ready food and invite groups sooner. Food, shelter, health, rest and relations affect attraction. Childhood is compressed into six minutes;
            adult migration supports growth while they grow up.
          </p>
          <p>Food surplus attention: {Math.round(foodAttention(g)*100)}%. Larger reserves attract arriving families more often and raise raider interest after the opening grace period. Housing and food safeguards still apply. Palisades, gates and trenches protect approaches; leave a gate for your workers. Stone walls arrive in Iron, flooded moats in Medieval.</p>
          <p role="status">{arrivalBlocker(g)}</p>
          <p>Settler attraction: {Math.round(villageAppeal(g)*100)}% · improve food security, spare housing, rest and peaceful relations. Exploration focus sends up to a quarter of adults (at most three); the others keep the village working.</p>
        </section>
      </div>
      <p><strong>Next age:</strong> {g.ageUpIssue(0) || "Ready — choose a development path in the age panel."}</p>
      <details>
        <summary>Exploration chronicle</summary>
        <p>Standing stones can yield worked stone, copper fragments or grain with planting seeds. An empty-handed explorer brings each one-time find home. Seed samples lead to cultivation trials; finding metal does not instantly unlock its technology.</p>
        <ul>
          {DISCOVERIES.map(d => {
            const entry = s.discoveries?.find(h => h.id === d.id);
            return <li key={d.id}><strong>{d.name}</strong>{" "}
              {entry ? `Recorded in the ${AGES[entry.age]} Age, year ${Math.floor(entry.time / yearSecondsOf(s)) + 1}.` : d.hint}
            </li>;
          })}
        </ul>
      </details>
      <section>
        <h3>Building plans & construction</h3>
        <p>Lay out an available building before you have its materials. Blue foundations are plans: people can walk through them. As supplies arrive, affordable plans reserve their full cost once and builders begin work. Smaller affordable projects can start while larger ones wait.</p>
        <p>Keep food secure first. Pause a plan to save materials for tools or another project. Unpaid plans can be cancelled freely.</p>
        {projects.length ? projects.map(b=><div key={b.id} className="mt-2 rounded-md border border-parchment/20 p-2">
          <strong>{BUILDINGS[b.type].name}</strong> · {planStatus(g,b)}
          <div className="mt-1 flex flex-wrap gap-2">
            <button type="button" className="min-h-11 rounded-md border border-bronze/30 px-2" onClick={()=>{g.selectEntity(b);engine.view.look.set(b.x,b.y-1.2,b.z);close();engine.pushHud();}}>Find site</button>
            <button type="button" className="min-h-11 rounded-md border border-bronze/30 px-2" onClick={()=>{g.orderConstruction(b);engine.pushHud();}}>Assign builders</button>
            {b.plannedCost&&<>
              <button type="button" className="min-h-11 rounded-md border border-bronze/30 px-2" onClick={()=>{b.planPaused=!b.planPaused;g.workBoard.reset();engine.pushHud();}}>{b.planPaused?"Resume plan":"Pause plan"}</button>
              <button type="button" className="min-h-11 rounded-md border border-bronze/30 px-2" onClick={()=>{g.selectEntity(b);g.recycleSelected();engine.pushHud();}}>Cancel plan</button>
              {planMissing(g,b).filter(n=>n.kind==="wood"||n.kind==="stone").map(n=><button key={n.kind} type="button" className="min-h-11 rounded-md border border-bronze/30 px-2" onClick={()=>{g.setLaborPriority(n.kind as "wood"|"stone");engine.pushHud();}}>Focus {n.kind==="wood"?"timber":"stone"}</button>)}
            </>}
          </div>
        </div>):<p>No projects queued. Choose a building from the bar to plan its site.</p>}
      </section>
      <h3>Campaign orders</h3>
      <ExpeditionPanel engine={engine}/>
      <MigrantTradePanel engine={engine}/>
      <p>Raiding is an explicit campaign; home food and construction workers keep their priorities.</p>
      <button onClick={()=>{g.raidRival();engine.pushHud();}}>Raid and pillage with selected adults</button>
      <button onClick={()=>{g.soundRecall();engine.pushHud();}}>Sound recall horn · return everyone home</button>
      <h3>Fields and harvest</h3>
      <p>Known cultivation: {t.cultivated?.join(", ")||"None yet — forage for wild crop samples and bring them home."}</p>
      <details>
      <summary>Crop experiments and varieties</summary>
      <ul>{CROPS.filter(k=>!t.cultivated?.includes(k)).map(kind=><li key={kind}>
        {CROP_NAMES[kind]} · {(t.cropSamples?.[kind]||0).toFixed(1)} samples at home
        {t.cropTrial?.kind===kind?` · trial ${Math.round(100*t.cropTrial.progress/t.cropTrial.duration)}%`:` · needs ${trialSamples(g,0)} samples; 30–45 work seconds`}
        <button disabled={cropBusy||!!t.cropTrial&&t.cropTrial.kind!==kind||s.units.filter(u=>u.hp>0&&u.team===0&&u.studyCrop===kind).length>=CROP_TRIAL_RULES.maximumPeople||!t.cropTrial&&((t.cropSamples?.[kind]||0)<trialSamples(g,0))} onClick={()=>startTrial(kind)}>{t.cropTrial?.kind===kind?"Add hands / resume trial":"Test cultivation"}</button>
      </li>)}</ul>
      {cropIssue&&<p role="alert">{cropIssue}</p>}
      <p>Trials use an adult’s working time at the hearth. They pause for sleep, storms and urgent food needs. Wild grain, pulses and tubers occur in different habitats; pulses exhaust soil more slowly.</p>
      </details>
      {farms.length === 0 ? (
        <p>No finished fields. Forage and hunt while you establish your first farm.</p>
      ) : (
        <ul>
          {farms.map((b) => {
            const field=fieldProductionReport(g,b),sown=b.crop?.year===cal.year&&(b.crop.planted||0)>0,canRest=cal.phase===0&&!sown;
            return <li key={b.id}>
              Field {b.id} · {fieldProductionSummary(g,b)} · fertility {Math.round((b.fertility??1)*100)}%
              <p className="text-xs text-parchment-dim">{Math.round(field.areaSquareMetres)} m² · soil {field.soil}% · {field.harvestUnitsPerSquareMetre.toFixed(1)} potential crop units/m² · {Math.ceil(field.sowSeconds+field.tendSeconds+field.harvestSeconds)} worker-seconds before hauling and processing</p>
              <button
                disabled={!canRest}
                title={canRest?"Choose fallow before sowing; soil recovers next spring.":"Choose fallow next spring, before sowing begins."}
                onClick={() => {
                  void orderField(engine,b.id,b.fallowYear===cal.year?'resume':'rest');
                }}
              >
                {b.fallowYear === cal.year ? "Plant this spring" : "Rest this year"}
              </button>
              <label title="Changes after sowing apply next spring; standing crops stay unchanged."> {sown||cal.phase!==0?"Next spring":"Plant"} <select value={b.cropType||b.crop?.kind||"grain"} onChange={e=>{void orderField(engine,b.id,e.target.value as "grain"|"pulses"|"tubers");}}>{(t.cultivated?.length?t.cultivated:["grain"]).map(k=><option key={k} value={k}>{k}</option>)}</select></label>
            </li>
          })}
        </ul>
      )}
      <details>
        <summary>Soil and crop rotation</summary>
        <p>
          Choose fallow in spring before sowing. The unsown field recovers fertility next spring.
          Pulses exhaust soil more slowly; changing crop after sowing plans next spring’s crop.
        </p>
      </details>
      {people.some(u=>u.enslavedFrom!==undefined)&&<section className="captive-panel"><h3>Captivity and guards</h3><p className="captive-note">One idle or holding guard watches up to three captives within 18 meters; an escort watches the person assigned. Hunger and forced work build resistance, and at 100% a captive may escape with carried goods. You can free them at any time.</p><ul className="captive-list">{people.filter(u=>u.enslavedFrom!==undefined).map(u=><li key={u.id}>{personName(u)} · {captivityDescription(u,guards.has(u.id))}{u.recalled&&<button onClick={()=>{sendCaptiveEscort(g,u.id);engine.pushHud();}}>Assign escort</button>}<button onClick={()=>{repatriateCaptive(g,u.id);engine.pushHud();}}>Send home</button></li>)}</ul>{[...new Set(people.filter(u=>u.enslavedFrom!==undefined).map(u=>u.enslavedFrom!))].map(team=><button key={team} onClick={()=>{freePeople(g,team);engine.pushHud();}}>Free captives from {g.tribe(team)?.name||"the former settlement"}</button>)}</section>}
      <h3>People and work</h3>
      <ul>
        {people.map((u) => (
          <li key={u.id}>
            <strong>{personName(u)}</strong> · {isDependent(g, u) ? "young" : u.type === "worker" ? "villager" : "defender"}
            · age {Math.floor(u.ageT / LIFE_YEAR_SECONDS)}{u.sickUntil ? " · recovering from fever" : ""}:{" "}
            {u.emergency
              ? u.workReason
              : u.order === "hold"
                ? u.workReason || "Holding position"
                : u.order === "idle"
                  ? u.workReason || (u.type === "worker" ? "Finding work" : "Guarding the village")
                  : u.order === "gather" && u.node && "type" in u.node && u.node.type === "farm"
                    ? u.workReason
                    : `${u.order}${u.job ? ` · ${u.job}` : ""}`}
          </li>
        ))}
      </ul>
      <h3>Caravans</h3>
      {s.routes.length === 0 ? (
        <p>
          No regular routes agreed. Single trades also need an adult to carry the goods there and
          back.
        </p>
      ) : (
        <ul>
          {s.routes.map((r) => (
            <li key={r.id}>
              {r.rival}: {r.status || "Preparing caravan"} · {r.giveAmt} {r.give} for {r.getAmt}{" "}
              {r.get}
              {r.caravan&&<p>{r.caravan.size} carriers · {r.caravan.guards} guards · {r.caravan.transport} transport · {r.caravan.trips} trips · {r.caravan.losses} carriers lost<br/>{r.caravan.lastResult||'No cargo home yet'}{Object.keys(r.caravan.received).length>0&&` · Total delivered: ${Object.entries(r.caravan.received).map(([kind,n])=>`${Math.floor(n||0)} ${kind}`).join(', ')}`}</p>}
              <button
                onClick={() => {
                  r.paused = !r.paused;
                  engine.pushHud();
                }}
              >
                {r.paused ? "Resume departures" : "Pause departures"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <h3>Neighbor relations</h3>
      {!s.tribes.some(n=>n.id>0&&n.id!==3&&(knownSettlement(g,n.id)||knownDiplomaticRelation(g,n.id).known)) && <p>Explore to find another settlement. Diplomacy begins with contact.</p>}
      {s.tribes
        .filter((n) => n.id > 0 && n.id !== 3 && (n.peaceTerm==='annexation' || knownSettlement(g,n.id)||knownDiplomaticRelation(g,n.id).known||activeCampaign(g,n.id)?.target===0))
        .map((n) => (
          <section key={n.id} className="ledger-neighbor">
            <SocietyFlag game={g} team={n.id}/>{" "}<strong>{n.name}</strong>
            {s.tradeReports?.filter(r=>r.team===n.id&&r.observation).map(r=><div key={r.team} className="ledger-report">
              <p>Trader report · {Math.floor((s.time-r.time)/60)} minutes ago. Estimated {r.observation!.populationLow}–{r.observation!.populationHigh} people near this settlement; {r.observation!.buildings} completed buildings observed. Distant towns and travelers are not counted.</p>
              <p>{Object.keys(r.observation!.stocks).length?`They reported: ${Object.entries(r.observation!.stocks).map(([kind,level])=>`${kind==='wood'?'logs':kind} ${level}`).join(' · ')}.`:'They kept their supply levels private. Trade offers are the available evidence.'} Send another trader to refresh this account.</p>
            </div>)}
            {n.peaceTerm && <p>Treaty: {PEACE_TERMS[n.peaceTerm]}.</p>}
            {n.tribute && <p>Tribute: {n.tribute.amount} logs every two minutes. {n.tribute.paid} delivered; {n.tribute.owed} owed (including shipments on the road). {n.tribute.remaining<0?'Continues until independence.':`${n.tribute.remaining} scheduled payments left.`}</p>}
            {n.peaceTerm==='puppet' && <button onClick={()=>{releasePuppet(g,n.id);engine.pushHud();}}>Grant independence</button>}
            {(()=>{const c=activeCampaign(g,n.id);if(!c||c.target!==0)return null;
              if(c.phase==='demand'&&c.demand)return <div role="alert">
                <p>{n.name} demands {c.demand.food} food and {c.demand.wood} logs, or war. {Math.max(0,Math.ceil(c.demand.expires-s.time))} seconds to answer.</p>
                <button onClick={()=>{const r=answerInvasionDemand(g,n.id,true);if(!r.accepted)g.banner(r.reason,5);engine.pushHud();}}>Pay the demand</button>
                <button onClick={()=>{answerInvasionDemand(g,n.id,false);engine.pushHud();}}>Refuse (war)</button>
              </div>;
              if(c.phase==='declared')return <p role="alert">{n.name} has declared war. Their host sets out in about {Math.max(0,Math.ceil(((c.prepareUntil??s.time)-s.time)/60))} minutes.</p>;
              if(c.phase==='marching')return <p role="alert">{n.name}'s host is marching on your village.</p>;
              if(c.phase==='siege')return <p role="alert">{n.name}'s host is at your hall.</p>;
              return null;})()}
            {knownDiplomaticRelation(g,n.id).hostile===true && n.peaceOffer && n.peaceOffer.expires>s.time && <div role="status">
              <p>{n.name} sues for peace: {PEACE_TERMS[n.peaceOffer.term]}. Expires in {Math.ceil(n.peaceOffer.expires-s.time)} seconds.</p>
              <button onClick={()=>{g.resolvePeaceTerm(n.id,n.peaceOffer!.term);engine.pushHud();}}>Accept peace offer</button>
              <button onClick={()=>{rejectPeace(g,n.id);engine.pushHud();}}>Reject offer</button>
              <p>You may send different terms below.</p>
            </div>}
            <button disabled={!knownSettlement(g,n.id)||knownDiplomaticRelation(g,n.id).hostile===true||s.units.some(u=>u.hp>0&&u.envoy?.kind==='trade'&&u.envoy.team===n.id)} onClick={()=>{g.sendDelegation(n.id,'trade');engine.pushHud();}}>
              {s.units.some(u=>u.hp>0&&u.envoy?.kind==='trade'&&u.envoy.team===n.id)?'Trade envoy travelling':'Send trade envoy'}
            </button>
            {knownSettlement(g,n.id)&&<TradeProposal engine={engine} team={n.id} />}
            {knownDiplomaticRelation(g,n.id).hostile===true && (
              <div className="flex flex-wrap gap-1">
                {peaceTerms.map(term => (
                  <div key={term} className="w-full">
                    <button disabled={!knownSettlement(g,n.id)||s.units.some(u=>u.envoy?.kind==='peace'&&u.envoy.team===n.id)} onClick={() => { g.proposePeace(n.id,term); engine.pushHud(); }}>
                      Propose {PEACE_TERMS[term].toLowerCase()}
                    </button>
                    <p>{peaceDescription[term]} Terms are discussed at the actual meeting.</p>
                  </div>
                ))}
              </div>
            )}
            <p>
              {!knownDiplomaticRelation(g,n.id).known?"Relations unknown":knownDiplomaticRelation(g,n.id).stale?"Last contact is stale":knownDiplomaticRelation(g,n.id).hostile===true ? "Hostile" : knownDiplomaticRelation(g,n.id).ally===true ? "Allied" : "At peace"}. Send a delegation for current trading terms; their private plans are unknown.
            </p>
            <button
              disabled={t.food < 30||!knownSettlement(g,n.id)}
              onClick={() => {
                g.sendDelegation(n.id,"gift");
                engine.pushHud();
              }}
            >
              Send gift carrier · 30 food{knownDiplomaticRelation(g,n.id).hostile===true ? " / seek truce" : ""}
            </button>
            {knownDiplomaticRelation(g,n.id).hostile!==true ? (
              <button
                disabled={t.food < 20 || (knownDiplomaticRelation(g,n.id).compactUntil||0)>s.time || !knownSettlement(g,n.id)||s.units.some(u=>u.envoy?.kind==='compact'&&u.envoy.team===n.id)}
                onClick={() => {
                  g.offerCompact(n.id);
                  engine.pushHud();
                }}
              >
                {(knownDiplomaticRelation(g,n.id).compactUntil || 0) > s.time
                  ? `Grazing compact holds · ${Math.ceil(((knownDiplomaticRelation(g,n.id).compactUntil || 0) - s.time) / 60)} min`
                  : "Offer grazing rights · 20 food"}
              </button>
            ) : null}
          </section>
        ))}
      <section className="mt-4">
        <h3>People and hearths</h3>
        <p>Village fatigue: {Math.round(people.reduce((sum,u)=>sum+(u.fatigue||0),0)/Math.max(1,people.length)*100)}%</p>
        <button onClick={()=>{close();engine.setPlacing("townhall");}}>Plan another settlement · {buildingCost("townhall",g).wood} logs</button>
        <p>Choose a distant resource clump. Building a hall provides shelter, not new people.</p>
        {(s.communities || []).filter(c=>c.team===0).map(c=><p key={c.hall}>{c.name} · {c.status} · {people.filter(u=>u.homeHall===c.hall).length} residents</p>)}
        {people.map(u=>{const traits=predisposition(u);return <p key={u.id}><strong>{personName(u)}</strong> · {isDependent(g,u)?"young":"adult"} · {u.workReason || u.order}
          {u.expedition && ` · ${u.expedition.food.toFixed(1)} journey food`}
          {` · fatigue ${Math.round((u.fatigue||0)*100)}%, pace ${Math.round(traits.speed*100)}%, strength ${Math.round(traits.strength*100)}%, appetite ${Math.round(traits.appetite*100)}%`}</p>;})}
        <h3>Life in the village</h3>
        {(s.lifeHistory || []).filter(e=>e.team===0).slice(-12).reverse().map((e,i)=><p key={i}>Year {Math.floor(e.time/yearSecondsOf(s))+1} · {e.text.replace(/^\[Contact \d+\] /,'')}</p>)}
      </section>
      <section>
        <h3>Farming tools</h3>
        <p>Fresh stone hoes speed sowing and tending by 25%; copper tools by 50%; iron tools by 70%. Field work wears them down. Broken tools allow hand work; paid repairs need a real work place. Stone hoes can be made and repaired at a hearth, town hall or crafting shelter; the shelter is faster. Metal sets need compatible metalworking facilities. Fields still need seeds, water and labor.</p>
        {people.filter(u=>u.farmTool||u.farmToolWork).map(u=><p key={u.id}>{personName(u)} · {u.farmTool?`${FARM_TOOLS[u.farmTool].name} · ${Math.round(farmToolCondition(u)*100)}%`:"Basic hand tools"}{u.farmToolWork&&<> · {u.farmToolWork.mode==='repair'?'repairing':'making'} {FARM_TOOLS[u.farmToolWork.kind].name.toLowerCase()} {Math.floor(100*u.farmToolWork.progress/u.farmToolWork.duration)}%{u.farmToolWork.paused&&<button onClick={()=>{resumeFarmToolWork(g,u);engine.pushHud();}}>{u.farmToolWork.mode==='repair'?'Resume paid repair':'Resume toolmaking'}</button>}</>}</p>)}
        <h3>Carrying equipment</h3>
        <p>Make a sled at a hearth or crafting shelter. Its owner carries twice as much. After 60 goods have actually arrived by sled, a crafting shelter can replace a sled with a handcart carrying three times as much.</p>
        <p>{Math.floor(t.haulagePractice||0)}/60 goods delivered by sled.</p>
        <p>Build a dugout at a fishing dock (20 logs, 2 stone, 75 seconds). Its maker can paddle across water with twice the hand-carried load, then portage on land at 80% walking speed. Select the carrier and order a destination or recall them as usual. Canoes can also fish known offshore grounds.</p>
        <p>Tame a discovered wild goat from a hearth or crafting shelter (10 food, 2 logs, 60 seconds). Its handler carries twice as much without a hauling speed penalty. Goats graze in warm seasons and need more village feed in winter. Movement or combat pauses taming; use the same action to resume without paying again.</p>
        {people.filter(u=>u.haulage||u.haulageWork).map(u=><p key={u.id}>{personName(u)} · {u.haulage?HAULAGE[u.haulage].name:"Hand carrying"}{u.haulageWork&&<> · making {HAULAGE[u.haulageWork.kind].name.toLowerCase()} {Math.floor(100*u.haulageWork.progress/u.haulageWork.duration)}%{u.haulageWork.paused&&<button onClick={()=>{if(!resumeHaulageWork(g,u))g.banner("Need empty hands and a reachable crafting workplace to resume",4);engine.pushHud();}}>Resume transport work</button>}</>}</p>)}
        <h3>Weapons and village defense</h3>
        <p>{t.spears} spears · {t.bows} bows · {t.blades} blades in stores. Equip empty-handed adults near a hall, store or barracks. They remain members of your village.</p>
        <p>Select a hearth to craft outdoors (three times slower), or build a crafting shelter for efficient spear and bow making. Crafting uses a resident’s working time; forge copper blades, iron swords or later steel blades for close combat.</p>
        <button className="my-2 block min-h-12 w-full rounded-md border border-bronze/30 bg-ink-soft px-3 py-2 text-left" onClick={()=>{const b=g.state.buildings.find(b=>b.team===0&&b.type==="workshop"&&g.finished(b))||g.state.buildings.find(b=>b.team===0&&b.type==="townhall"&&g.finished(b));if(b){g.clearSelect();b.selected=true;g.state.selBld=b;engine.view.look.set(b.x,b.y,b.z);close();engine.pushHud();}}}>Choose crafting shelter or hearth · recipes are on the building</button>
        {g.state.buildings.some(b=>b.team===0&&b.type==="forge"&&g.finished(b))&&<button className="my-2 block min-h-12 w-full rounded-md border border-bronze/30 bg-ink-soft px-3 py-2 text-left" onClick={()=>{const b=g.state.buildings.find(b=>b.team===0&&b.type==="forge"&&g.finished(b))!;g.clearSelect();b.selected=true;g.state.selBld=b;engine.view.look.set(b.x,b.y,b.z);close();engine.pushHud();}}>Choose forge · make metal blades</button>}
        {people.filter(u=>u.weaponWork).map(u=><p key={u.id}>{personName(u)} · {WEAPONS[u.weaponWork!.kind].name} {Math.floor(100*u.weaponWork!.progress/u.weaponWork!.duration)}% · {u.order==='hold'&&!u.weaponWork!.paused?'assigned':'paused by another order'}{(u.order!=='hold'||u.weaponWork!.paused)&&<button onClick={()=>{resumeWeaponWork(engine.game,u);engine.pushHud();}}>Resume weapon making</button>}</p>)}
        <button className="my-2 block min-h-12 w-full rounded-md border border-bronze/30 bg-ink-soft px-3 py-2 text-left disabled:opacity-50" onClick={()=>engine.callToArms()}>Arm selected adults (all available if none selected)</button>
        <button className="my-2 block min-h-12 w-full rounded-md border border-bronze/30 bg-ink-soft px-3 py-2 text-left disabled:opacity-50" disabled={!militia.length} onClick={()=>engine.standDown()}>Stand down militia · return to work</button>
        <p>Sea raids grow over the early waves, then level off. Their size is limited by your surviving adults, health, weapons and defenses. Losses bring a longer recovery interval and reduced pressure on the next wave. Raids never overlap another sea band, including its retreat.</p>
        <p>Select a group, then Pillage a discovered camp, or right-click a target. Relations turn hostile when the raid arrives. Move away or sound the recall horn to withdraw. Raiders carry supplies from ruined stores home; supplies are never granted remotely.</p>
        {s.buildings.filter(b=>b.hp<=0&&b.lootTeam===0&&b.raidLoot&&Object.values(b.raidLoot).some(n=>(n||0)>0)&&g.exploredAt(b.x,b.z)).map(b=><button key={b.id} className="my-2 block min-h-12 w-full rounded-md border border-bronze/30 bg-ink-soft px-3 py-2 text-left disabled:opacity-50" onClick={()=>{g.issuePillage(b);close();engine.pushHud();}}>Recover remaining loot from {g.tribe(b.team).name} ruins</button>)}
        {people.filter(u=>(u.combatXP||0)>0).map(u=><p key={u.id}>{personName(u)} · combat practice {Math.round((combatPractice(u)-1)*100)}% damage bonus</p>)}
      </section>
      <p className="mt-4 text-sm">
        Nearby danger triggers sheltering and an armed militia response. Returning militia resume
        civilian work after the danger passes.
      </p>
      <button className="guide-close" onClick={close}>
        Return to the village
      </button>
    </dialog>
  );
}
