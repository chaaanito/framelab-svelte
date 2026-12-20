import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GestureHold} from '../ai/engine.mjs';
import {createGestureFeedback,waitForGesture} from '../src/lib/gesture-feedback.js';
const component=readFileSync(new URL('../src/components/Capture.svelte',import.meta.url),'utf8');
const elements=new Map([...component.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{hidden:true,textContent:'',dataset:{},value:0,classList:new Set()}]));
for(const el of elements.values())el.classList.remove=el.classList.delete.bind(el.classList);
const $=id=>{assert.ok(elements.has(id),`missing ${id}`);return elements.get(id)};
const ui=createGestureFeedback($);
ui.show('Victory',1.5);assert.equal($('gestureFeedback').hidden,false);assert.equal($('gestureTime').textContent,'1.5s');assert.equal($('gestureIcon').textContent,'✌️');
ui.update(0,true);assert.equal($('gestureState').textContent,'Hold steady…');
ui.update(.5,true);assert.equal($('gestureProgress').value,50);assert.equal($('gestureTime').textContent,'0.8s');
ui.update(.999,true);assert.equal($('gesturePercent').textContent,'99%');assert.equal($('gestureTime').textContent,'0.1s');
ui.update(0,false);assert.equal($('gestureTime').textContent,'1.5s');assert.equal($('gestureProgress').value,0);
ui.update(1,true);assert.equal($('gestureTime').textContent,'✓');assert.equal($('gestureProgress').value,100);
ui.hide();assert.equal($('gestureFeedback').hidden,true);assert.equal($('gestureProgress').value,0);assert.equal($('captureCenter').classList.has('gestureActive'),false);
ui.show('Open_Palm',3);assert.equal($('gestureTime').textContent,'3.0s');assert.equal($('gestureIcon').textContent,'✋');
const good=[{categoryName:'Victory',score:.9}], bad=[{categoryName:'Victory',score:.5}];
async function simulate(frames,{manualAt=Infinity,cancelAt=Infinity}={}){
 let i=0;const updates=[];const result=await waitForGesture({hold:new GestureHold('Victory',.75,1000),isManual:()=>i>=manualAt,assertActive:()=>{if(i>=cancelAt)throw Error('Cancelled');if(i>=frames.length)throw Error('ran out of frames')},readFrame:()=>frames[i].frame===null?null:{currentTime:frames[i].frame},recognize:()=>frames[i].gestures,now:()=>frames[i].time,delay:async()=>{i++},onUpdate:(p,d)=>updates.push([p,d])});return {result,updates};
}
const f=(time,frame,gestures=good)=>({time,frame,gestures});
let a=await simulate([f(0,0),f(500,1),f(1000,2)]);assert.equal(a.result,'gesture');assert.deepEqual(a.updates,[[0,true],[.5,true],[1,true]]);
a=await simulate([f(0,0),f(500,1),f(600,2,bad),f(700,3),f(1200,4),f(1700,5)]);assert.deepEqual(a.updates,[[0,true],[.5,true],[0,false],[0,true],[.5,true],[1,true]]);
a=await simulate([f(0,0),f(500,1),f(1000,1),f(1200,1),f(1300,2),f(1800,3),f(2300,4)]);assert.deepEqual(a.updates,[[0,true],[.5,true],[0,false],[0,true],[.5,true],[1,true]]);
a=await simulate([f(0,0),f(500,1),f(800,null)],{manualAt:2});assert.equal(a.result,'manual');assert.equal(a.updates.length,2);
await assert.rejects(simulate([f(0,0),f(500,1)],{cancelAt:1}),/Cancelled/);
console.log('PASS: gesture HUD, real hold progress, confidence loss, frozen frames, manual start, cancellation and reset');
