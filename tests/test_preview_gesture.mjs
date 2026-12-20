import assert from 'node:assert/strict';
import {PreviewGestureGate} from '../src/lib/preview-gesture.js';
import {setupPreviewControls} from '../src/lib/preview-controls.js';
import {newConfig,normalizeConfig} from '../src/lib/settings.js';
const sign=(categoryName,score=.95)=>[{categoryName,score}];
const config={holdMs:1000,confidence:.75,neutralMs:300,graceMs:500};
function fixture(){const gate=new PreviewGestureGate(config);let t=0;return {gate,feed(g,n=1){let r;for(let i=0;i<n;i++){r=gate.step(g,t);t+=100;}return r},jump(){t+=700;}};}
for(const [gesture,action] of [['Victory','qr'],['Thumb_Up','again'],['Open_Palm','home']]){
 const f=fixture();assert.equal(f.feed(sign(gesture),30).phase,'arming','held pose must not arm');assert.equal(f.feed([],6).phase,'ready');assert.equal(f.feed(sign(gesture),5).progress,.4);assert.equal(f.feed(sign(gesture),6).phase,'confirmed');assert.equal(f.feed(sign(gesture),20).action,null);assert.equal(f.feed([],4).action,action);assert.equal(f.feed(sign(gesture),30).action,null,'no repeats without rearming');
}
let f=fixture();f.feed([],6);f.feed(sign('Victory'),6);assert.equal(f.feed(sign('Victory',.5)).progress,0);assert.equal(f.feed(sign('Victory'),1).progress,0);assert.equal(f.feed([...sign('Victory'),...sign('Thumb_Up')]).phase,'ready');f.feed(sign('Victory'),11);assert.equal(f.feed(sign('Thumb_Up')).phase,'arming');
f=fixture();f.feed([],6);f.feed(sign('Victory'),11);f.jump();assert.equal(f.feed([]).action,null,'stale confirmed gesture cannot execute');assert.equal(f.feed([],6).phase,'ready');
f=fixture();f.feed([],6);f.feed(sign('Victory'),11);assert.equal(f.feed(sign('Victory',.6)).phase,'arming','confidence loss is not confirmation');
assert.equal(normalizeConfig({previewGestures:false,previewGestureHold:9}).previewGestureHold,5);assert.equal(normalizeConfig({previewGestures:false}).previewGestures,false);assert.equal(newConfig().previewGestures,true);
console.log('PASS: all 3 commands, release-to-confirm, grace, no duplicate, low confidence, multiple hands, stale frames and saved settings');
// Exercise real controller with injectable camera and recognizer; no model/network required.
const ids=new Map();const $=id=>{if(!ids.has(id))ids.set(id,{hidden:false,style:{},dataset:{},textContent:'',value:0});return ids.get(id);};
const events=new Map();globalThis.document={hidden:false,addEventListener:(k,v)=>events.set(k,v),removeEventListener:k=>events.delete(k)};
const video=$('previewVideo');video.readyState=2;video.currentTime=0;video.play=async()=>{};
let clock=0,fn=null,recognized=[],actions=[],closed=0,tracks=[],loads=0;
function media(){const track={readyState:'live',stop(){this.readyState='ended'}};tracks.push(track);return {getTracks:()=>[track],getVideoTracks:()=>[track]};}
let ctx={$,view:'preview',gallery:{toggleQR(){actions.push('qr');return true;}},capture:{start(){actions.push('again');ctx.view='capture';controller.stop();}},show(v){actions.push(v);ctx.view=v;controller.stop();}};
const controller=setupPreviewControls(ctx,{getMedia:async()=>media(),load:async()=>({createEngine:async c=>{loads++;assert.equal(c.removeBg,false);return {recognize:()=>recognized,close(){closed++}};}}),now:()=>clock,schedule:f=>(fn=f,1),unschedule:()=>fn=null});
const flush=()=>new Promise(r=>setTimeout(r,0));
function frame(g,n=1,fresh=true){recognized=g;for(let i=0;i<n;i++){clock+=120;if(fresh)video.currentTime+=.12;fn?.();}}
controller.start({...newConfig(),previewGestureHold:1});await flush();assert(fn);assert.equal($('previewCameraBox').hidden,false);frame([],30);frame(sign('Victory'),10);assert.equal($('previewGestureProgress').value,100);frame([],7);assert.deepEqual(actions,['qr']);frame([],30);frame(sign('Open_Palm'),5);frame(sign('Open_Palm'),8,false);assert.equal($('previewGestureProgress').value,0);assert.deepEqual(actions,['qr']);frame([],30);frame(sign('Thumb_Up'),10);frame([],7);assert.deepEqual(actions,['qr','again']);assert.equal(tracks.at(-1).readyState,'ended');assert.equal(fn,null);assert.equal(closed,1);
ctx.view='preview';controller.start(newConfig());await flush();document.hidden=true;events.get('visibilitychange')();assert.equal(tracks.at(-1).readyState,'ended');assert.equal($('previewGesturePanel').hidden,false);assert.equal(fn,null);document.hidden=false;controller.dispose();assert.equal(events.size,0);
console.log('PASS: real preview controller, live progress, frozen-frame reset, next-session camera cleanup, hidden-tab cleanup');
// Permission resolved after navigation: stale stream is immediately closed, no model is loaded.
let resolveMedia;const late=setupPreviewControls(ctx,{getMedia:()=>new Promise(r=>resolveMedia=r),load:async()=>{throw Error('must not load');}});ctx.view='preview';late.start(newConfig());late.stop();const lateStream=media();resolveMedia(lateStream);await flush();assert.equal(lateStream.getTracks()[0].readyState,'ended');late.dispose();
console.log('PASS: cancelled camera acquisition cleanup');
