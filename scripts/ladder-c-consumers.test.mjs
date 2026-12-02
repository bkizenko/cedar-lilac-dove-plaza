import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {adorn,adornIssue,adornPrestige,ADORN_RULES,takeGiftCloth,giveGiftCloth} from '../src/game/ladder/adorn.ts';
import {civicPrestige} from '../src/game/civicPrestige.ts';
import {applyPlayerTradeCommand,playerTradeModel} from '../src/game/playerTrade.ts';
import {tradeKindsFor,TRADE_KINDS} from '../src/game/tradeNeeds.ts';
import {newWorldArgs,FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';

function village(c=true){const f=nativeDairyVillage(),g=decodeGame(f.save);if(c)g.state.ladderC=1;else delete g.state.ladderC;g.tribe(0).age=3;
 const t=g.tribe(0);t.items??={};
 if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&g.finished(b))){const home=g.campOf(0),b=g.makeBld('townhall',home.x,home.z,0);g.state.buildings.push(b);g.rebuildWalk();}
 return g;}
const hall=g=>g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&g.finished(b));
test('options: ladderC maps to ladderCVersion and the Full preset carries it',()=>{
 const base={preset:'random',size:1560,difficulty:'normal',yearLength:1800,skin:'auto',wildCraft:false,sharedRoutes:false,seaTides:false,previewRiverbanks:false,sectionalShips:false};
 assert.equal(newWorldArgs({...base,ladderC:true}).request.ladderCVersion,1);
 assert.equal(newWorldArgs(base).request.ladderCVersion,undefined);
 assert.equal(newWorldArgs({...base,fullHearthwild:true}).request.ladderCVersion,1);
 assert.equal(FULL_HEARTHWILD_FLAGS.ladderCVersion,1);
 const g=new Game();g.reset(5,undefined,{ladderCVersion:1});assert.equal(g.state.ladderC,1);
});
test('default games never see the ladder C goods in trade lists or observations',()=>{
 const g=village(false);
 for(const k of ['blueCloth','purpleCloth','marbleSlab'])assert.ok(!tradeKindsFor(g).includes(k));
 assert.deepEqual(tradeKindsFor(g),TRADE_KINDS.filter(k=>!['blueCloth','purpleCloth','marbleSlab','broadcloth','glassPane','ink','coal','coke','pigIron'].includes(k)));
 assert.ok(!playerTradeModel(g,1).goods.some(x=>['blueCloth','purpleCloth','marbleSlab'].includes(x.kind)));
 const c=village(true);assert.ok(tradeKindsFor(c).includes('marbleSlab'));
});
test('adornments are refused in default worlds and need the stock and a finished target',()=>{
 const g=village(false);assert.match(adornIssue(g,{target:'regalia'}),/no marble/);
 const c=village(true),h=hall(c);assert.ok(h);
 assert.match(adornIssue(c,{target:'building',id:h.id}),/Needs 8/);
 assert.match(adornIssue(c,{target:'hanging',id:h.id,cloth:'blueCloth'}),/Needs 4/);
 assert.match(adornIssue(c,{target:'building',id:999999}),/Only a finished/);
});
test('marble facing, hangings and regalia spend real stock and add prestige rows; the save round-trips',()=>{
 const g=village(true),h=hall(g),t=g.tribe(0);
 Object.assign(t.items,{marbleSlab:ADORN_RULES.facing.townhall.slabs+2,blueCloth:6,purpleCloth:4});
 const before=civicPrestige(g).total;
 assert.equal(adorn(g,{target:'building',id:h.id}).accepted,true);assert.equal(t.items.marbleSlab,2);
 assert.equal(adorn(g,{target:'building',id:h.id}).accepted,false,'once per building');
 assert.equal(adorn(g,{target:'hanging',id:h.id,cloth:'blueCloth'}).accepted,true);assert.equal(t.items.blueCloth,6-ADORN_RULES.hanging.blueCloth.cloth);
 assert.equal(adorn(g,{target:'hanging',id:h.id,cloth:'purpleCloth'}).accepted,true);
 assert.equal(adorn(g,{target:'regalia'}).accepted,false,'not enough purple left');
 t.items.purpleCloth=2;t.items.blueCloth=1;assert.equal(adorn(g,{target:'regalia'}).accepted,true);assert.equal(t.items.purpleCloth,0);
 const expect=ADORN_RULES.facing.townhall.points+ADORN_RULES.hanging.blueCloth.points+ADORN_RULES.hanging.purpleCloth.points+ADORN_RULES.regalia.points;
 assert.equal(adornPrestige(g).total,expect);assert.equal(civicPrestige(g).total,before+expect);
 const raw=encodeGame(g);validateGameSave(raw);const r=decodeGame(JSON.parse(JSON.stringify(raw)));
 assert.equal(civicPrestige(r).total,before+expect);
 raw.state.ladderCWorks.hangings.push({id:5,cloth:'gold'});assert.throws(()=>decodeGame(JSON.parse(JSON.stringify(raw))));
});
test('the adorn command dispatches through the player trade path',()=>{
 const g=village(true),h=hall(g);g.tribe(0).items.purpleCloth=3;
 const r=applyPlayerTradeCommand(g,{kind:'adorn',adorn:{target:'hanging',id:h.id,cloth:'purpleCloth'}});assert.equal(r.accepted,true,r.reason);
});
test('a food gift carries one bolt of dyed cloth in ladder C worlds only',()=>{
 const d=village(false);d.tribe(0).items.purpleCloth=2;assert.equal(takeGiftCloth(d),null);assert.equal(d.tribe(0).items.purpleCloth,2);
 const g=village(true);g.tribe(0).items.purpleCloth=1;g.tribe(0).items.blueCloth=1;
 assert.equal(takeGiftCloth(g),'purpleCloth');assert.equal(g.tribe(0).items.purpleCloth,0);assert.equal(takeGiftCloth(g),'blueCloth');assert.equal(takeGiftCloth(g),null);
 const rival=g.state.tribes.find(t=>t.id!==0&&t.id!==3&&t.alive),tr=rival.trust||0;giveGiftCloth(g,rival.id,'purpleCloth');
 assert.equal(rival.items.purpleCloth,1);assert.ok(rival.trust>tr||rival.trust===1);assert.equal(g.state.ladderCWorks.gifts,1);
});
