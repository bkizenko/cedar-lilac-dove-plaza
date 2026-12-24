import test from'node:test';import assert from'node:assert/strict';import{registerHooks}from'node:module';import{readFileSync,existsSync}from'node:fs';import{fileURLToPath}from'node:url';import ts from'typescript';import React from'react';import{renderToStaticMarkup}from'react-dom/server';
registerHooks({resolve(s,c,next){let target=s.startsWith('@/')?new URL('../src/'+s.slice(2),import.meta.url).href:s;try{return next(target,c);}catch(e){if(target.startsWith('.')||target.startsWith('file:'))for(const ext of['.ts','.tsx']){const u=new URL(target+ext,c.parentURL);if(existsSync(u))return next(u.href,c);}throw e;}},load(url,c,next){if(url.endsWith('.tsx'))return{format:'module',shortCircuit:true,source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText};return next(url,c);}});
const{NeedsTradeSheet}=await import('../src/ui/NeedsTradeControls.tsx');
const model=()=>({kind:'needs-trade',team:1,partnerKnown:true,partners:[{id:1,name:'Neighbours'}],goods:[{kind:'food',label:'Food',held:120,maxOffer:36},{kind:'wood',label:'Timber',held:58,maxOffer:36},{kind:'pottery',label:'Pottery',held:2,maxOffer:8}],offers:[]});
const render=(m,inboxOnly=false)=>renderToStaticMarkup(React.createElement(NeedsTradeSheet,{model:m,inboxOnly,busy:false,run:()=>assert.fail('render cannot dispatch')})).replace(/<!--.*?-->/g,'');
const {choices,limit}=await import('../src/ui/tradeChoices.ts');
test('picture tiles name supported goods and enforce owned stock and offer limits without mutation',()=>{
 const m=model();
 Object.assign(m.goods[0],{offerWorth:1});
 const before=JSON.stringify(m),html=render(m);
 assert.match(html,/You give Food, 120 held/);
 assert.match(html,/You give Pottery, 2 held/);
 assert.match(html,/maximum offer 36/);
 assert.equal(limit(m.goods[0]),36);
 assert.equal(choices(m.goods[0],m.goods[1]).lots.at(-1).amount,36);
 assert.equal(limit(m.goods[2]),2);
 assert.doesNotMatch(html,/<select|<input/);
 assert.match(html,/<button(?![^>]*disabled)[^>]*>Offer<\/button>/);
 assert.equal(JSON.stringify(m),before);
});
test('incoming terms are from the player viewpoint; insufficient stock blocks acceptance but never decline; an empty inbox is invisible',()=>{
 const m=model();assert.equal(render(m,true),'');
 m.offers.push({id:7,from:1,to:0,partner:1,partnerName:'Neighbours',give:{kind:'food',amount:8},get:{kind:'wood',amount:16},phase:'proposed',status:'Offer received',canAnswer:true,answerIssue:'Need 16 timber to accept',answerBy:100,ownCarriers:null});
 const html=render(m,true),text=html.replace(/<[^>]+>/g,'');
 assert.match(text,/You give16 TimberThey give8 Food/);
 assert.match(html,/Need 16 timber to accept/);
 assert.doesNotMatch(html,/>Accept<|Goods to offer|carriers/);
 const actions=s=>[...s.matchAll(/<button([^>]*)>(Accept|No thanks|Suggest something else)<\/button>/g)].map(b=>{
  assert.doesNotMatch(b[1],/\sdisabled(?:=|\s|$)/);
  return b[2];
 });
 assert.deepEqual(actions(html),['No thanks','Suggest something else']);
 m.offers[0].answerIssue=null;
 assert.deepEqual(actions(render(m,true)),['No thanks','Accept']);
});
test('both sides respect the lot cap and select the cheapest equivalent return, with workshops outside Trade',()=>{
 const m=model();Object.assign(m.goods[0],{lot:8,offerWorth:2});Object.assign(m.goods[1],{lot:4,askWorth:1,maxOffer:24});
 const html=render(m),q=choices(m.goods[0],m.goods[1]);
 assert.match(html,/8 Food/);assert.match(html,/16 Timber/);
 assert.equal(q.receive(20),24);
 assert.deepEqual(q.lots.at(-1),{amount:12,take:24});
 assert.equal(q.receive(11),22);
 assert.doesNotMatch(html,/<details|Strike coins|Press a batch|Craft container/);
 m.goods[0].held=3;
 const short=render(m);
 assert.match(short,/Need 5 more food/);
 assert.match(short,/<button[^>]*disabled[^>]*>Offer<\/button>/);
});
