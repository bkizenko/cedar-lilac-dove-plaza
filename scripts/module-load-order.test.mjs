// Cheap source-level guard for the 2026-12-03 production crash (autoDefence.ts
// called a registry that lived in autoLabour.ts at module top level; the two
// modules import each other, so in the bundled chunk the call ran before the
// registry's declarations existed: "Vgt is not a function").
//
// ESM rule this test enforces: a module-top-level call may only target (or be
// handed) bindings that are fully initialised when the call runs. For an
// imported binding that holds exactly when the exporting module does NOT
// (transitively, through value imports) import the calling file back: then it
// is a dependency, evaluated first and completely, in every bundler's output.
// If the exporter is in an import cycle with the caller, it is a leaf-registry
// problem: move the registry into a module that imports nothing from the cycle
// (see src/game/practiceBuilderRegistry.ts) or, if provably safe, allowlist it.
// Local callees must be function declarations or declared above the call.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync,existsSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import ts from 'typescript';

/** 'relative/file.ts::calleeName' entries that are reviewed and known safe. Keep empty if you can. */
const ALLOW=new Set([
 // Known latent cycles found when this guard was introduced (2026-12-03). The built bundle of FIX1
 // (release 05-55-31) passes scripts/bundle-smoke.mjs, so they currently happen to load in a safe
 // order, but that order is accidental. Follow-up: move each registry into a leaf module like
 // practiceBuilderRegistry.ts, then delete these entries.
 'game/forces/fireResponse.ts::fireHooks',
 'game/forces/fireResponse.ts::setFireExtrasSanitizer',
 'game/languages/index.ts::registerMethodTransferModifier',
]);
const GLOBALS=new Set(['Object','Array','Math','Number','String','JSON','Symbol','Reflect','Promise','Map','Set','console','globalThis','Date','Intl','Error']);

const walk=d=>readdirSync(d).flatMap(n=>{const p=join(d,n);return statSync(p).isDirectory()?walk(p):/\.tsx?$/.test(n)&&!/\.d\.ts$/.test(n)?[p]:[];});

export function scan(srcRoot,scanDir){
 const parsed=new Map();
 const parse=f=>{let s=parsed.get(f);if(!s){s=ts.createSourceFile(f,readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true);parsed.set(f,s);}return s;};
 const resolveSpec=(spec,from)=>{
  let base;
  if(spec.startsWith('@/'))base=join(srcRoot,spec.slice(2));
  else if(spec.startsWith('.'))base=resolve(dirname(from),spec);
  else return null;
  for(const c of [base,base+'.ts',base+'.tsx',join(base,'index.ts'),join(base,'index.tsx')])if(existsSync(c)&&statSync(c).isFile())return c;
  return null;
 };
 const valueImports=new Map();
 const imports=f=>{
  let r=valueImports.get(f);if(r)return r;
  r=[];valueImports.set(f,r);
  for(const st of parse(f).statements){
   let spec,type=false;
   if(ts.isImportDeclaration(st)){
    const c=st.importClause;spec=st.moduleSpecifier.text;
    if(c){type=c.isTypeOnly||(!c.name&&c.namedBindings&&ts.isNamedImports(c.namedBindings)&&c.namedBindings.elements.length>0&&c.namedBindings.elements.every(e=>e.isTypeOnly));}
   }else if(ts.isExportDeclaration(st)&&st.moduleSpecifier){spec=st.moduleSpecifier.text;type=st.isTypeOnly;}
   if(spec&&!type){const t=resolveSpec(spec,f);if(t)r.push(t);}
  }
  return r;
 };
 const reaches=(from,target)=>{const seen=new Set(),stack=[from];while(stack.length){const n=stack.pop();if(n===target)return true;if(seen.has(n))continue;seen.add(n);stack.push(...imports(n));}return false;};
 const importedFrom=(sf,file)=>{ // local name -> resolved module (value imports only)
  const m=new Map();
  for(const st of sf.statements){
   if(!ts.isImportDeclaration(st)||!st.importClause||st.importClause.isTypeOnly)continue;
   const t=resolveSpec(st.moduleSpecifier.text,file);if(!t)continue;
   const c=st.importClause;
   if(c.name)m.set(c.name.text,t);
   if(c.namedBindings){if(ts.isNamespaceImport(c.namedBindings))m.set(c.namedBindings.name.text,t);else for(const e of c.namedBindings.elements)if(!c.isTypeOnly&&!e.isTypeOnly)m.set(e.name.text,t);}
  }
  return m;
 };
 const declaresFunction=(file,name)=>parse(file).statements.some(st=>ts.isFunctionDeclaration(st)&&st.name&&st.name.text===name);
 const problems=[];
 for(const file of walk(scanDir)){
  const sf=parse(file),imp=importedFrom(sf,file),rel=file.slice(srcRoot.length+1);
  const local=new Map(); // name -> {fn:boolean,pos}
  for(const st of sf.statements){
   if(ts.isFunctionDeclaration(st)&&st.name)local.set(st.name.text,{fn:true,pos:st.getStart()});
   else if(ts.isVariableStatement(st))for(const d of st.declarationList.declarations)if(ts.isIdentifier(d.name))local.set(d.name.text,{fn:false,pos:st.getStart()});
   else if(0){}
   if(ts.isClassDeclaration(st)&&st.name)local.set(st.name.text,{fn:false,pos:st.getStart()});
  }
  const check=(name,at,role)=>{
   // Handing over a hoisted function declaration is safe even inside a cycle; calling it is not (its body may touch bindings not yet initialised).
   if(role==='argument'&&imp.has(name)&&declaresFunction(imp.get(name),name))return;
   if(GLOBALS.has(name)||ALLOW.has(`${rel}::${name}`))return;
   const line=sf.getLineAndCharacterOfPosition(at.getStart()).line+1;
   if(imp.has(name)){
    const target=imp.get(name);
    if(reaches(target,file))problems.push(`${rel}:${line} top-level ${role} "${name}" comes from ${target.slice(srcRoot.length+1)}, which imports ${rel} back (import cycle): the binding may not be initialised when this runs in the bundle. Move it to a leaf module.`);
    return;
   }
   const l=local.get(name);
   if(l&&!l.fn&&l.pos>at.getStart())problems.push(`${rel}:${line} top-level ${role} "${name}" is declared later in the same file.`);
  };
  const rootOf=e=>{while(ts.isPropertyAccessExpression(e)||ts.isElementAccessExpression(e)||ts.isCallExpression(e)||ts.isNonNullExpression(e))e=e.expression;return ts.isIdentifier(e)?e.text:null;};
  for(const st of sf.statements){
   if(!ts.isExpressionStatement(st))continue;
   let e=st.expression;while(ts.isVoidExpression(e)||ts.isParenthesizedExpression(e)||ts.isAwaitExpression(e))e=e.expression;
   if(!ts.isCallExpression(e))continue;
   const root=rootOf(e.expression);if(root)check(root,st,'call to');
   for(const a of e.arguments)if(ts.isIdentifier(a))check(a.text,st,'argument');
  }
 }
 return problems;
}

test('module-top-level side-effect calls in src/game only use bindings that are initialised first',()=>{
 const src=resolve(new URL('../src',import.meta.url).pathname);
 const problems=scan(src,join(src,'game'));
 assert.deepEqual(problems,[],'\n'+problems.join('\n'));
});

test('the guard flags the incident shape and accepts the leaf-registry fix',()=>{
 const dir=mkdtempSync(join(tmpdir(),'hw-order-'));
 try{
  const w=(p,t)=>{mkdirSync(dirname(join(dir,'src',p)),{recursive:true});writeFileSync(join(dir,'src',p),t);};
  // incident: autoDefence registers into autoLabour, which imports autoDefence back
  w('game/autoLabour.ts',"import {runDefence} from './autoDefence';export let picker=()=>null;export const registerPicker=f=>{picker=f;};export const go=()=>runDefence();");
  w('game/autoDefence.ts',"import {registerPicker} from './autoLabour';export const runDefence=()=>1;registerPicker(runDefence);");
  const bad=scan(join(dir,'src'),join(dir,'src/game'));
  assert.equal(bad.length,1,bad.join('\n'));assert.match(bad[0],/autoDefence\.ts.*registerPicker.*import cycle/);
  // fix: registry in a leaf with no imports
  w('game/registry.ts',"export let picker=()=>null;export const registerPicker=f=>{picker=f;};");
  w('game/autoLabour.ts',"import {runDefence} from './autoDefence';import {picker} from './registry';export const go=()=>runDefence()&&picker();");
  w('game/autoDefence.ts',"import {registerPicker} from './registry';export const runDefence=()=>1;registerPicker(runDefence);");
  assert.deepEqual(scan(join(dir,'src'),join(dir,'src/game')),[]);
  // local const declared after the call
  w('game/late.ts',"setup();const setup=()=>1;");
  const late=scan(join(dir,'src'),join(dir,'src/game'));
  assert.equal(late.length,1);assert.match(late[0],/late\.ts.*declared later/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
