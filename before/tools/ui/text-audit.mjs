#!/usr/bin/env node
// Counts the words players can read in src/ui. node tools/ui/text-audit.mjs [--max 6] [--list] [--fail]
// Finds text written inside JSX, and sentence-like strings in .tsx files. Text built in .ts files or by the simulation is not counted.
import ts from 'typescript';import {readdirSync,readFileSync,statSync} from 'node:fs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]??true;};const MAX=Number(arg('max',6));
const files=[];(function walk(d){for(const f of readdirSync(d)){const p=d+'/'+f;if(statSync(p).isDirectory())walk(p);else if(f.endsWith('.tsx')&&!/Test|Performance/.test(f))files.push(p);}})('src/ui');
const out=[];const n=t=>t.split(/\s+/).filter(w=>/[a-z]/i.test(w)).length;
for(const f of files){const s=ts.createSourceFile(f,readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const add=(t,node)=>{t=t.trim().replace(/\s+/g,' ');if(!/[a-z]{2}/i.test(t)||/^M-?\d/.test(t))return;out.push({f,line:s.getLineAndCharacterOfPosition(node.getStart()).line+1,t,w:n(t)});};
 (function v(x){if(ts.isJsxText(x))add(x.text,x);else if((ts.isStringLiteral(x)||ts.isNoSubstitutionTemplateLiteral(x)||ts.isTemplateExpression(x))&&!ts.isImportDeclaration(x.parent)){const t=ts.isTemplateExpression(x)?x.head.text+x.templateSpans.map(q=>'#'+q.literal.text).join(''):x.text;if(/[a-z]+ [a-z]+/i.test(t)&&/^[A-Z“‘]/.test(t.trim()))add(t,x);}ts.forEachChild(x,v);})(s);}
const words=out.reduce((a,x)=>a+x.w,0),long=out.filter(x=>x.w>MAX).sort((a,b)=>b.w-a.w);const by={};for(const x of out)by[x.f]=(by[x.f]||0)+x.w;
console.log(`${out.length} pieces of text, ${words} words, ${long.length} over ${MAX} words`);
for(const[f,w]of Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,12))console.log(String(w).padStart(6),f);
const tell={semicolon:/;/,'real / actual / physical':/\b(real|actual|actually|physical|physically)\b/i,'does not / not a / never':/\b(does not|do not|not a|never|cannot)\b/i};for(const[k,r]of Object.entries(tell))console.log(String(out.filter(x=>r.test(x.t)).length).padStart(6),'use',k);
if(process.argv.includes('--list'))for(const x of long)console.log(`${x.w}\t${x.f}:${x.line}\t${x.t}`);
if(process.argv.includes('--fail')&&long.length)process.exit(1);
