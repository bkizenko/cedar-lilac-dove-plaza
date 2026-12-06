// Favourite seeds: storage and model (src/game/favouriteSeeds.ts) and the New game plumbing. A favourite recreates the MAP and the rivals placed from the seed.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {addFavourite,applyFavourite,defaultSeedName,favouriteFromState,loadFavourites,parseSeedInput,removeFavourite,renameFavourite,saveFavourites,sanitizeFavourites,withSeed,FAVOURITE_SEEDS_KEY,MAX_FAVOURITES} from '../src/game/favouriteSeeds.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs,FULL_HEARTHWILD_FLAGS,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';
const mem=()=>{const m=new Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>void m.set(k,v),m};};
const mk=(seed,preset,extra={})=>{const g=new Game();g.reset(seed,21,{preset,size:1040,difficulty:'normal',startSiteVersion:1,peopleVersion:1,skin:{mode:'preset',skinId:'civ:skoldar'},...FULL_HEARTHWILD_FLAGS,...extra});g.enterIsland();return g;};
const sig=g=>JSON.stringify({t:g.state.tribes.map(t=>[t.name,t.x,t.z]),c:g.world.camps,u:g.state.units.map(u=>[u.team,u.type,u.x.toFixed(2),u.z.toFixed(2)]),sk:g.state.skins.people});

test('parseSeedInput: whole numbers up to 32 bits, normalised like the game; junk is null',()=>{
 assert.equal(parseSeedInput('1234567'),1234567);assert.equal(parseSeedInput(' Seed -42 '),-42);assert.equal(parseSeedInput('1,234'),1234);
 assert.equal(parseSeedInput('4294967295'),-1);assert.equal(parseSeedInput('2147483648'),-2147483648);
 for(const bad of ['','abc','1.5','4294967296','-2147483649','12345678901','0x10','1e3'])assert.equal(parseSeedInput(bad),null,bad);
});
test('default seed name is "Seed <number> · <size> · <people>"',()=>{
 assert.equal(defaultSeedName(77,1560,{mode:'preset',skinId:'civ:skoldar'}),'Seed 77 · Large · '+defaultSeedName(77,1560,{mode:'preset',skinId:'civ:skoldar'}).split(' · ')[2]);
 assert.match(defaultSeedName(-5,1040,{mode:'random'}),/^Seed -5 · Standard · Random people$/);
});
test('storage round trip, newest first, same map saved twice keeps one entry and takes the new name',()=>{
 const s=mem(),g=mk(777,'river-valley');
 const a=favouriteFromState(g.state,{id:'a',now:1});assert.equal(a.seed,777);assert.equal(a.size,1040);assert.equal(a.preset,'river-valley');assert.equal(a.gentleStart,true);
 let list=addFavourite([],a);const g2=mk(778,'continents');list=addFavourite(list,favouriteFromState(g2.state,{id:'b',name:'  Coast  ',now:2}));
 assert.deepEqual(list.map(x=>x.id),['b','a']);assert.equal(list[0].name,'Coast');
 list=addFavourite(list,{...a,id:'zzz',name:'Renamed'});assert.equal(list.length,2);assert.equal(list.find(x=>x.id==='a').name,'Renamed');
 assert.equal(saveFavourites(list,s),true);assert.deepEqual(loadFavourites(s),list);
 list=renameFavourite(list,'b','Big river');assert.equal(list[0].name,'Big river');assert.equal(renameFavourite(list,'b','   ')[0].name,'Big river');
 list=removeFavourite(list,'b');assert.deepEqual(list.map(x=>x.id),['a']);
});
test('survives a corrupt or hand-edited record, blocked storage, and caps the list',()=>{
 const s=mem();s.setItem(FAVOURITE_SEEDS_KEY,'{not json');assert.deepEqual(loadFavourites(s),[]);
 s.setItem(FAVOURITE_SEEDS_KEY,JSON.stringify({version:1,items:[{seed:'x',size:1040},{seed:5,size:999},{seed:5,size:1040,preset:'nope',skin:{mode:'bogus'},name:'  '},null,7]}));
 const l=loadFavourites(s);assert.equal(l.length,1);assert.equal(l[0].preset,'random');assert.equal(l[0].skin.mode,'preset');assert.match(l[0].name,/^Seed 5 · Standard/);
 assert.deepEqual(loadFavourites(null),[]);assert.equal(saveFavourites([],null),false);assert.equal(saveFavourites([],{getItem(){return null},setItem(){throw new Error('full')}}),false);
 const many=Array.from({length:MAX_FAVOURITES+20},(_,i)=>({id:'i'+i,seed:i,size:1040,preset:'random',skin:{mode:'random'},name:'n'+i}));assert.equal(sanitizeFavourites(many).length,MAX_FAVOURITES);
 let big=[];for(let i=0;i<MAX_FAVOURITES+5;i++)big=addFavourite(big,{id:'k'+i,name:'k',seed:i,size:1040,preset:'random',skin:{mode:'random'},gentleStart:true,savedAt:i});assert.equal(big.length,MAX_FAVOURITES);
});
test('a favourite from a game is saved with its size, map type, start site and people; a game with no seed gives none',()=>{
 const g=mk(31337,'highland-lake',{skin:{mode:'preset',skinId:'civ:skoldar'}});const f=favouriteFromState(g.state);
 assert.deepEqual([f.seed,f.size,f.preset,f.gentleStart,f.skin],[31337,1040,g.state.worldOptions.preset,true,g.state.skins.request]);
 const old=mk(5,'river-valley',{startSiteVersion:0});assert.equal(favouriteFromState(old.state).gentleStart,false);
 assert.equal(favouriteFromState({}),null);assert.equal(favouriteFromState(null),null);assert.equal(favouriteFromState({seed:1.5}),null);
});
test('New game from a favourite gives the same terrain, rivals and people as the saved game (whole world, not only the player)',()=>{
 const a=mk(777,'random');const f=favouriteFromState(a.state);assert.notEqual(f.preset,'random');
 const o=applyFavourite(defaultStartOptions('new'),f);const args=newWorldArgs(coreStartOptions(o),false);
 assert.equal(args.seed,777);assert.equal(args.request.size,1040);assert.equal(args.request.preset,f.preset);assert.equal(args.request.startSiteVersion,1);
 const b=new Game();b.reset(args.seed,21,{...args.request,geologyVersion:undefined});b.enterIsland();
 assert.equal(sig(b),sig(a));assert.ok(b.state.tribes.length>=2,'rivals exist');
 assert.deepEqual([b.world.size,b.state.seed],[a.world.size,a.state.seed]);
});
test('a favourite saved without the gentle start recreates that start; seeded defaults stay untouched',()=>{
 const f={...favouriteFromState(mk(5,'river-valley').state),gentleStart:false};
 assert.equal(newWorldArgs(coreStartOptions(applyFavourite(defaultStartOptions('new'),f))).request.startSiteVersion,undefined);
 // plain New game: no seed key anywhere, gentle start still forced on, request identical to before the feature
 const plain=newWorldArgs(coreStartOptions(defaultStartOptions('new')));assert.equal('seed' in plain,false);assert.equal(plain.request.startSiteVersion,1);
 assert.equal('seed' in DEFAULT_START_OPTIONS,false);
 assert.equal('seed' in withSeed({...DEFAULT_START_OPTIONS,seed:5},null),false);assert.equal(withSeed(DEFAULT_START_OPTIONS,9).seed,9);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,seed:1.5}).seed,undefined);
});
