import assert from 'node:assert/strict';
import {GestureHold,maskAlpha} from '../ai/engine.mjs';
const g=new GestureHold('Victory',.75,1000), good=[{categoryName:'Victory',score:.9}];
assert.equal(g.update(good,0),0);assert.equal(g.update(good,500),.5);assert.equal(g.update(good,1000),1);
assert.equal(g.update([],1100),0);assert.equal(g.update(good,1200),0);assert.equal(g.update(good,2000),0);assert.equal(g.update([{categoryName:'Victory',score:.74}],2100),0);assert.equal(g.update(good,2200),0);
assert.equal(maskAlpha(0,.5,.25),0);assert.equal(maskAlpha(1,.5,.25),255);assert.equal(maskAlpha(.5,.5,.25),128);assert.equal(maskAlpha(.49,.5,0),0);assert.equal(maskAlpha(.5,.5,0),255);assert.equal(maskAlpha(NaN,.5,.25),0);
console.log('PASS: gesture hold, confidence, release, dropped frames, mask alpha and zero softness');
