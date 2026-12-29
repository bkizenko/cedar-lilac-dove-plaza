/** Match the first native contacts with a held spear company and after an ordered withdrawal. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {beginFight,buildField,plainField,rosterOf,setEnemy} from '../src/game/battleField.ts';
import {TRAMPLE,trample} from '../src/game/charge.ts';
import {blowWatch,factsFor,formationOf,unitCombatRole} from '../src/game/combatDoctrine.ts';
import {bracedFront} from '../src/game/combatSpacing.ts';
import {FORMATION_RULES} from '../src/game/formations.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {braced as heldBrace,placeOf} from '../src/game/heldRanks.ts';
import {makePace} from '../src/game/meleeKinds.ts';
import {mulberry32} from '../src/game/rng.ts';
import {strikeSide} from '../src/game/strike.ts';

const dt=.05;
const round=value=>Math.round(value*100)/100;
const degrees=radians=>radians*180/Math.PI;
const relative=(bearing,facing)=>Math.atan2(Math.sin(bearing-facing),Math.cos(bearing-facing));

function flankStart(g,spears,riders,angle){
  const center=spears.reduce((at,u)=>({x:at.x+u.x/spears.length,z:at.z+u.z/spears.length}),{x:0,z:0});
  for(const rider of riders){
    const dx=rider.x-center.x,dz=rider.z-center.z;
    const x=center.x+dx*Math.cos(angle)+dz*Math.sin(angle);
    const z=center.z+dz*Math.cos(angle)-dx*Math.sin(angle);
    assert.ok(g.walkable(x,z)&&g.workBoard.connected(g,x,z,center.x,center.z));
    assert.ok(Math.abs(Math.hypot(dx,dz)-Math.hypot(x-center.x,z-center.z))<1e-8);
    Object.assign(rider,{x,z,tx:x,tz:z,y:g.travelHeight(x,z),facing:rider.facing+angle});
    g.invalidateRoute(rider);
  }
}

function recordContacts(g,spears,riders,start){
  const eligible=()=>spears.filter(u=>formationOf(g,u)&&u.hp>u.maxHp*.2&&!u.rout&&!u.withdraw&&!u.prisoner&&
    ['hold','move','attack','attackmove'].includes(u.order)).length;
  const slots=()=>spears.filter(u=>placeOf(g,u)).length;
  const flooredInRank=()=>spears.filter(u=>u.floored&&placeOf(g,u)).map(u=>u.id);
  const sample=(spear,rider)=>{
    const line=formationOf(g,spear),bearing=Math.atan2(rider.x-spear.x,rider.z-spear.z);
    return {
      time:round(g.state.time-start),spear:spear.id,rider:rider.id,eligible:eligible(),slots:slots(),
      unitBearing:round(degrees(relative(bearing,spear.facing))),side:strikeSide(spear,rider),
      groupBearing:line?round(degrees(relative(bearing,line.facing))):null,groupSize:line?.memberIds.length??0,
      groupMorale:line?.morale??null,groupKind:line?.kind??null,groupFacing:line?.facing??null,groupRawCohesion:line?.cohesion??null,
      groupTeam:line?.team??null,spearTeam:spear.team,spearOrder:spear.order,spearHp:spear.hp,
      spearInCustody:!!spear.prisoner,spearAboard:!!spear.boat,spearRole:unitCombatRole(spear),riderRole:unitCombatRole(rider),
      cohesion:line?round(line.cohesion):null,effectiveCohesion:round(factsFor(g,spear,false).cohesion),held:heldBrace(g,spear),regularBrace:bracedFront(g,spear,rider),
      floored:!!spear.floored,flooredInRank:flooredInRank(),
    };
  };
  const seen={strike:null,trample:null,recoil:null};
  let strikeDepth=0,firstStrikeReasons=null;
  const watch=blowWatch.get(g);
  blowWatch.set(g,(team,matchup)=>{
    watch?.(team,matchup);
    firstStrikeReasons?.push(...matchup.reasons);
  });
  const hit=g.dealDamage.bind(g);
  g.dealDamage=(rider,spear,...args)=>{
    const geometry=!seen.strike&&riders.includes(rider)&&spears.includes(spear)?sample(spear,rider):null;
    const hp=spear.hp,clock=geometry?rider.cd:0,nominalRecovery=geometry?rider.rof*makePace(rider):0;
    strikeDepth++;
    if(geometry)firstStrikeReasons=[];
    try {
      const result=hit(rider,spear,...args);
      if(geometry&&hp>spear.hp)seen.strike={...geometry,damage:round(hp-spear.hp),clock,nominalRecovery,recovery:round(clock/nominalRecovery),reasons:firstStrikeReasons};
      return result;
    } finally {
      strikeDepth--;
      if(geometry)firstStrikeReasons=null;
    }
  };
  const apply=g.applyCombatDamage.bind(g);
  g.applyCombatDamage=(team,target,amount,id,...args)=>{
    const rider=strikeDepth===0&&spears.includes(target)&&riders.find(unit=>unit.id===id);
    const spear=strikeDepth===0&&riders.includes(target)&&spears.find(unit=>unit.id===id);
    const geometry=rider&&!seen.trample?sample(target,rider):spear&&!seen.recoil?sample(spear,target):null;
    const hp=target.hp,result=apply(team,target,amount,id,...args);
    if(geometry&&hp>target.hp){
      const contact={...geometry,damage:round(hp-target.hp),attempted:round(amount)};
      if(rider)seen.trample=contact;
      else seen.recoil=contact;
    }
    return result;
  };
  return {eligible,slots,seen};
}

function trial(bearing,withdraw,contactType='strike',late,riderCount=4){
  const prior=Math.random;
  Math.random=mulberry32(1);
  try {
    const settings=plainField();
    settings.age=4;
    settings.enemy='still';
    settings.armies=[
      {groups:[{type:'spearman',count:4}],skill:1},
      {groups:[{type:'cavalry',count:riderCount}],skill:1},
    ];
    const g=buildField(settings),{mine,theirs}=rosterOf(g);
    assert.deepEqual([mine.length,theirs.length],[4,riderCount]);
    flankStart(g,mine,theirs,bearing*Math.PI/180);
    beginFight(g,settings);
    assert.ok(applyEngineCommand(g,{kind:'hold-selected',unitIds:mine.map(u=>u.id)}).accepted);
    const start=g.state.time,contact=recordContacts(g,mine,theirs,start);
    for(let i=0;i<20;i++)g.step(dt);
    assert.equal(contact.slots(),4,'the actual company forms with four spears');
    if(withdraw){
      const reserve=mine[1];
      assert.ok(applyEngineCommand(g,{kind:'fall-back',unitIds:[reserve.id]}).accepted);
      assert.equal(reserve.withdraw?.by,'order');
    }
    // Give the same unit a native rank update before the rival host starts.
    for(let i=0;i<5;i++)g.step(dt);
    assert.equal(contact.slots(),withdraw?0:4);
    assert.equal(contact.eligible(),withdraw?3:4);
    let attackTicks=0,withdrawal,flooring,trackedSpear;
    const cohesionChanges=[];
    if(contactType==='strike'){
      setEnemy(g,settings,'attack');
      for(;attackTicks<20/dt&&!contact.seen.strike;attackTicks++){
        if(late&&attackTicks===late.tick){
          assert.equal(contact.slots(),4,'the four places remain held just before withdrawal');
          const reserve=mine.find(u=>u.id!==late.target);
          assert.ok(reserve);
          trackedSpear=mine.find(u=>u.id===late.target);
          assert.ok(trackedSpear);
          cohesionChanges.push({time:round(g.state.time-start),raw:formationOf(g,trackedSpear).cohesion,slots:contact.slots()});
          if(late.floor){
            // Preset a separate member's prone state. The strike still comes
            // from native movement and contact in the next simulation ticks.
            reserve.floored={at:g.state.time,until:g.state.time+2};
            flooring={id:reserve.id,tick:attackTicks};
          }else{
            assert.ok(applyEngineCommand(g,{kind:'fall-back',unitIds:[reserve.id]}).accepted);
            assert.equal(reserve.withdraw?.by,'order');
            withdrawal={id:reserve.id,tick:attackTicks};
          }
        }
        g.step(dt);
        if(trackedSpear){
          const raw=formationOf(g,trackedSpear).cohesion;
          if(raw!==cohesionChanges.at(-1).raw)
            cohesionChanges.push({time:round(g.state.time-start),raw,slots:contact.slots()});
        }
      }
    }else{
      // Put one rider at the same collision distance and pace for each row.
      // Rank state comes from the normal simulation above.
      const standing=mine.filter(u=>!u.withdraw);
      const angle=standing[0].facing+bearing*Math.PI/180;
      const dx=Math.sin(angle),dz=Math.cos(angle);
      const spear=standing.reduce((outer,u)=>u.x*dx+u.z*dz>outer.x*dx+outer.z*dz?u:outer);
      const rider=theirs[0],x=spear.x+dx*1.8,z=spear.z+dz*1.8;
      if(contactType==='floored')spear.floored={at:g.state.time,until:g.state.time+2};
      assert.ok(g.walkable(x,z));
      Object.assign(rider,{x,z,y:g.travelHeight(x,z)});
      const speed=TRAMPLE.pace+3;
      assert.ok(trample(g,rider,-dx*speed,-dz*speed)>0);
      assert.equal(contact.seen.trample?.spear,spear.id);
    }
    assert.deepEqual(g.simulationErrors,[]);
    return {startBearing:bearing,riderCount,withdraw,attackTicks,withdrawal,flooring,cohesionChanges,...contact.seen};
  } finally {
    Math.random=prior;
  }
}

test('a native rider strike doubles recovery at a held front and not at the group flank',()=>{
  const cases=[0,120].flatMap(bearing=>[false,true].map(withdraw=>trial(bearing,withdraw)));
  console.log('native first strikes',JSON.stringify(cases));
  const strikes=cases.map(row=>row.strike);
  for(const strike of strikes)assert.ok(strike&&strike.damage>0);
  assert.deepEqual(strikes.map(s=>[s.eligible,s.slots]),[[4,4],[3,0],[4,4],[3,0]]);
  assert.ok(strikes.slice(0,2).every(s=>Math.abs(s.groupBearing)<60));
  assert.ok(strikes.slice(2).every(s=>Math.abs(s.groupBearing)>60));
  assert.deepEqual(strikes.map(s=>s.recovery),[2,1,1,1]);
  assert.equal(strikes[2].side,'front','the individual turns to meet the group-flank attack');
  assert.equal(strikes[2].held,true);
});

test('trample and recoil use the standing spear and its live bearing independently of the strike clock',()=>{
  const cases=[0,90].flatMap(bearing=>[false,true].map(withdraw=>trial(bearing,withdraw,'trample')));
  const floored=trial(0,false,'floored'),oblique=trial(67,false,'trample');
  console.log('controlled passes',JSON.stringify([...cases,floored,oblique]));
  const [front,broken,flank,brokenFlank]=cases;
  assert.deepEqual(cases.map(({trample:t})=>[t.eligible,t.slots,t.side]),[
    [4,4,'front'],[3,0,'front'],[4,4,'side'],[3,0,'side'],
  ]);
  assert.equal(front.trample.spear,broken.trample.spear);
  assert.equal(flank.trample.spear,brokenFlank.trample.spear);
  assert.equal(front.recoil?.spear,front.trample.spear);
  assert.equal(front.recoil?.attempted,TRAMPLE.hurt);
  assert.ok(front.recoil.damage>0);
  assert.equal(front.trample.attempted,round(broken.trample.attempted*TRAMPLE.braced));
  assert.ok(front.trample.damage<broken.trample.damage);
  for(const row of [broken,flank,brokenFlank,floored]){
    assert.equal(row.trample.attempted,broken.trample.attempted);
    assert.equal(row.recoil,null);
  }
  assert.equal(floored.trample.spear,front.trample.spear);
  assert.equal(floored.trample.held,true);
  assert.equal(floored.trample.floored,true);
  assert.equal(oblique.trample.regularBrace,false);
  assert.equal(oblique.trample.side,'front');
  assert.equal(oblique.recoil?.attempted,TRAMPLE.hurt);
});


test('the first native rider blow measures a late Fall back while group cohesion remains',()=>{
  const intact=trial(0,false);
  assert.ok(intact.strike);
  const late=trial(0,false,'strike',{tick:intact.attackTicks-5,target:intact.strike.spear});
  console.log('matched late withdrawal',JSON.stringify({intact,late}));
  assert.ok(late.strike);
  assert.ok(late.withdrawal);
  assert.deepEqual([intact.strike.eligible,intact.strike.slots],[4,4]);
  assert.deepEqual([late.strike.eligible,late.strike.slots],[3,0]);
  assert.ok(late.strike.cohesion>=.5);
  assert.deepEqual([late.strike.rider,late.strike.spear],[intact.strike.rider,intact.strike.spear]);
  assert.ok([intact.strike,late.strike].every(hit=>Math.abs(hit.groupBearing)<60&&hit.damage>0));
  assert.equal(late.strike.held,false);
  assert.equal(late.strike.regularBrace,true);
  assert.ok(late.strike.effectiveCohesion>=.5);
  assert.equal(late.strike.recovery,2);
  assert.ok(late.strike.reasons.some(reason=>reason.startsWith('Formed spears break the charge')));
  assert.ok(late.strike.damage>intact.strike.damage);
});


test('rider recovery follows refreshed group cohesion while the same frontage is empty',()=>{
  const intact=trial(0,false);
  assert.ok(intact.strike);
  const matched=lead=>trial(0,false,'strike',{tick:intact.attackTicks-lead,target:intact.strike.spear});
  const afterFirstUpdate=matched(15);
  const stillBraced=matched(63),belowThreshold=matched(64);
  console.log('updated spear cohesion',JSON.stringify({afterFirstUpdate,stillBraced,belowThreshold}));
  for(const row of [afterFirstUpdate,stillBraced,belowThreshold]){
    assert.ok(row.strike&&row.withdrawal);
    assert.deepEqual([row.strike.spear,row.strike.rider],[intact.strike.spear,intact.strike.rider]);
    assert.deepEqual([row.strike.eligible,row.strike.slots],[3,0]);
    assert.ok(Math.abs(row.strike.groupBearing)<60&&Math.abs(row.strike.time-intact.strike.time)<=.15);
    assert.ok(row.cohesionChanges.some(change=>change.time<row.strike.time&&change.slots===0));
  }
  assert.equal(stillBraced.strike.time,belowThreshold.strike.time);
  assert.equal(stillBraced.withdrawal.tick-belowThreshold.withdrawal.tick,1);
  assert.ok(afterFirstUpdate.strike.cohesion>intact.strike.cohesion);
  assert.deepEqual([afterFirstUpdate.strike.recovery,stillBraced.strike.recovery,belowThreshold.strike.recovery],[2,2,1]);
  assert.ok(stillBraced.strike.effectiveCohesion>=.5&&belowThreshold.strike.effectiveCohesion<.5);
  const brokeCharge=row=>row.strike.reasons.some(reason=>reason.startsWith('Formed spears break the charge'));
  assert.deepEqual([afterFirstUpdate,stillBraced,belowThreshold].map(brokeCharge),[true,true,false]);
  assert.ok(belowThreshold.strike.damage>stillBraced.strike.damage);
});

test('a different floored spear keeps its held place at the first native rider hit',()=>{
  const intact=trial(0,false);
  assert.ok(intact.strike);
  const floor=trial(0,false,'strike',{tick:intact.attackTicks-5,target:intact.strike.spear,floor:true});
  console.log('floored member at contact',JSON.stringify(floor));
  assert.ok(floor.strike&&floor.flooring);
  assert.deepEqual([floor.strike.spear,floor.strike.rider,floor.strike.time],[intact.strike.spear,intact.strike.rider,intact.strike.time]);
  assert.deepEqual(floor.strike.flooredInRank,[floor.flooring.id]);
  assert.equal(floor.strike.floored,false);
  assert.deepEqual([floor.strike.eligible,floor.strike.slots,floor.strike.recovery],[4,4,2]);
  assert.equal(floor.strike.damage,intact.strike.damage);
});

test('four held spears and six riders record distinct native front and flank recovery',()=>{
  const cases=[0,120,-120].map(bearing=>trial(bearing,false,'strike',undefined,6));
  console.log('unequal native first strikes',JSON.stringify(cases));
  for(const row of cases){
    const hit=row.strike;
    assert.ok(hit&&hit.damage>0,`no damaging melee strike from a ${row.startBearing}° start`);
    assert.ok(hit.clock>0&&hit.nominalRecovery>0);
    assert.equal(hit.recovery,hit.regularBrace?2:1);
  }
  const front=cases[0].strike;
  assert.deepEqual([front.eligible,front.slots],[4,4]);
  assert.ok(front.regularBrace&&Math.abs(front.groupBearing)<60,'the opening front stayed braced at impact');
  const flank=cases.slice(1).map(row=>row.strike).find(hit=>hit.eligible===4&&hit.slots===4&&
    hit.riderRole==='mounted'&&hit.spearRole==='spear'&&hit.groupTeam===hit.spearTeam&&
    hit.spearHp>0&&!hit.spearInCustody&&!hit.spearAboard&&['attack','hold','attackmove'].includes(hit.spearOrder)&&
    ['line','shieldWall','phalanx'].includes(hit.groupKind)&&hit.groupRawCohesion>=.5&&hit.groupMorale>FORMATION_RULES.wavering&&
    Number.isFinite(hit.groupBearing)&&Math.abs(hit.groupBearing)>60&&Math.abs(hit.groupBearing)<120);
  assert.ok(flank,'neither angled start produced a live flank strike against four held places');
  assert.equal(flank.recovery,1);
});
