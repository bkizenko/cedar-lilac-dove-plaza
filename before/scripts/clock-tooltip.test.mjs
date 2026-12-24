import test from 'node:test';
import assert from 'node:assert/strict';
import {placeClockTip,TIP_GAP,TIP_MARGIN} from '../src/ui/tooltipPlace.ts';

const box=(left,top,right,bottom)=>({left,top,right,bottom});

test('measured clock tips fit below the speed row and beside alerts on laptop screens',()=>{
 for(const [w,h,x,bottom,alerts] of [
  [1024,768,376,145,632],
  [1280,720,488,153,888],
  [1440,900,648,153,1048],
 ]){
  const row=box(x,87,w-12,bottom);
  const blocked=[box(12,92,78,564),box(alerts,bottom+8,w-12,340)];
  for(const [width,height] of [[80,52],[101,77],[309,77],[340,100]]){
   for(const left of [x+6,x+175,w-72]){
    const anchor=box(left,94,left+52,bottom-7);
    const tip=placeClockTip(anchor,row,{width,height},{w,h},blocked);
    assert.ok(tip&&!tip.above);
    assert.equal(tip.top,bottom+TIP_GAP);
    assert.ok(tip.left>=78+TIP_GAP&&tip.left+width<=alerts-TIP_GAP);
    assert.ok(tip.top+height<=h-TIP_MARGIN);
   }
  }
 }
});

test('a centered tip moves only when needed and recovers when an alert closes',()=>{
 const row=box(488,87,1268,153),anchor=box(727,94,779,146);
 const place=boxes=>placeClockTip(anchor,row,{width:309,height:77},{w:1280,h:720},boxes);
 const normal={left:598.5,top:161,above:false};
 assert.deepEqual(place([]),normal);
 assert.deepEqual(place([box(888,161,1268,340)]),{...normal,left:571});
 assert.deepEqual(place([box(0,161,1280,270)]),{...normal,top:278});
 assert.deepEqual(place([]),normal);
 assert.equal(place([box(0,161,1280,720)]),null);
});
