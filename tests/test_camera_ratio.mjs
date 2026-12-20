import assert from 'node:assert/strict';
import {cameraConstraints,cropGeometry,captureRatios,drawCapture} from '../src/lib/camera-ratio.js';
import {normalizeConfig,newConfig} from '../src/lib/settings.js';
assert.equal(newConfig().captureRatio,'native');assert.equal(normalizeConfig({ratio:'16:9'}).captureRatio,'native');
assert.equal(normalizeConfig({captureRatio:'bogus'}).captureRatio,'native');
for(const r of ['16:9','4:3','5:4','3:2'])assert.equal(normalizeConfig({ratio:r}).ratio,r);
for(const r of captureRatios){
 const c=normalizeConfig({captureRatio:r,ratio:'4:5',camera:'test'});assert.equal(c.captureRatio,r);assert.equal(c.ratio,'4:5');
 const constraints=cameraConstraints(c);assert.deepEqual(constraints.deviceId,{exact:'test'});assert.equal('aspectRatio' in constraints,r!=='native');
 for(const [w,h] of [[1920,1080],[640,480],[1080,1920],[4000,3000]]){
  const g=cropGeometry(w,h,r,640);assert(g.sx>=-1e-8&&g.sy>=-1e-8&&g.sw<=w+1e-8&&g.sh<=h+1e-8);assert(Math.max(g.width,g.height)<=640);assert(Math.abs(g.sx*2+g.sw-w)<1e-7&&Math.abs(g.sy*2+g.sh-h)<1e-7);
  const target=r==='native'?w/h:r.split(':').map(Number).reduce((a,b)=>a/b);assert(Math.abs(g.width/g.height-target)<.01);
 }
}
const g=cropGeometry(1920,1080,'4:3');assert.deepEqual(g,{sx:240,sy:0,sw:1440,sh:1080,width:1440,height:1080});
const calls=[],canvas={getContext:()=>({translate:(...a)=>calls.push(['translate',...a]),scale:(...a)=>calls.push(['scale',...a]),drawImage:(...a)=>calls.push(['draw',...a])})}, source={videoWidth:1920,videoHeight:1080};
assert.equal(drawCapture(canvas,source,'4:3',true),canvas);assert.deepEqual(calls,[['translate',1440,0],['scale',-1,1],['draw',source,240,0,1440,1080,0,0,1440,1080]]);
console.log('PASS: capture ratios, camera constraints, centered crop, mirrored output, legacy setting migration');
