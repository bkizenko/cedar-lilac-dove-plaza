import test from 'node:test';import assert from 'node:assert/strict';
import {RenderScaleGovernor,RENDER_SCALE_RULES as R} from '../src/game/renderScale.ts';
const feed=(g,ms,seconds)=>{const out=[];for(let t=0;t<seconds*1000;t+=ms){const r=g.observe(ms);if(r!==null)out.push(r);}return out;};

test('a machine inside the frame budget keeps full resolution; hitches and the settle period are ignored',()=>{
 const g=new RenderScaleGovernor();
 assert.deepEqual(feed(g,16.7,120),[]);assert.equal(g.scale,1);
 for(let i=0;i<50;i++)assert.equal(g.observe(900),null);
 assert.equal(g.scale,1);
 const cold=new RenderScaleGovernor();assert.deepEqual(feed(cold,40,R.settleSeconds-1),[],'slow frames while shaders compile do not count');
});

test('sustained slow frames lower the render scale step by step, never below the floor',()=>{
 const g=new RenderScaleGovernor();
 const changes=feed(g,33.3,120);
 assert.deepEqual(changes,R.steps.slice(1));assert.equal(g.scale,R.steps.at(-1));
});

test('resolution comes back after a calm spell, and a failed restore waits twice as long before the next try',()=>{
 const g=new RenderScaleGovernor(),frames=(ms,windows)=>{const out=[];for(let i=0;i<windows*R.windowFrames;i++){const r=g.observe(ms);if(r!==null)out.push(r);}return out;};
 g.rest(0);
 assert.deepEqual(frames(33.3,1),[R.steps[1]]);
 const calm=Math.ceil(R.holdSeconds/(R.windowFrames*16.7/1000));
 assert.deepEqual(frames(16.7,calm-1),[],'not before the hold');
 assert.deepEqual(frames(16.7,1),[1],'restored after the hold');
 assert.deepEqual(frames(33.3,1),[R.steps[1]],'the probe failed: straight back down');
 assert.deepEqual(frames(16.7,calm),[],'no second try after the first hold');
 assert.deepEqual(frames(16.7,calm),[1],'second try after double the hold');
});

test('a picture kept waiting by our own code keeps its sharpness; one kept waiting by the graphics chip gives some up',()=>{
 const run=(work)=>{const g=new RenderScaleGovernor();g.rest(0);for(let i=0;i<R.windowFrames*4;i++)g.observe(33.3,true,work);return g.scale;};
 assert.equal(run(24),1);assert.ok(run(5)<1);assert.ok(run(undefined)<1);
});
