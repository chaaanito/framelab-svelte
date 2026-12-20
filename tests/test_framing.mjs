import assert from 'node:assert/strict';
import {newConfig,normalizeConfig} from '../src/lib/settings.js';
import {cropGeometry,captureRatios} from '../src/lib/camera-ratio.js';
import {coverCrop,framingGeometry,outputSize,slotPixels,collageToCamera} from '../src/lib/framing-geometry.js';
import {fit} from '../src/lib/collage.js';
const legacy=normalizeConfig({count:4,ratio:'3:2'});assert.equal(legacy.guideEnabled,true);assert.equal(legacy.guideMode,'both');
const valid=normalizeConfig({...legacy,guideEnabled:false,guideMode:'outline',guideDark:32,guideBlur:17,guideOutline:false,guideForeground:false});assert.deepEqual(normalizeConfig(valid),valid);
assert.equal(normalizeConfig({guideMode:'bad',guideDark:1000,guideBlur:-1}).guideMode,'both');assert.equal(normalizeConfig({guideDark:1000,guideBlur:-1}).guideDark,100);assert.equal(normalizeConfig({guideDark:1000,guideBlur:-1}).guideBlur,0);
let c={...newConfig(),ratio:'3:2',resolution:1800,slots:[{x:.1,y:.1,w:.8,h:.675,angle:0}]};
assert.deepEqual(outputSize(c),{W:1800,H:1200});let g=framingGeometry(c,0,1600,1200);assert.equal(g.p.w/g.p.h,16/9);assert.deepEqual(g.crop,{sx:0,sy:150,sw:1600,sh:900});
let im={width:1600,height:1200},calls=[];fit({drawImage:(...args)=>calls.push(args)},im,0,0,1440,810);assert.deepEqual(calls[0],[im,0,150,1600,900,0,0,1440,810]);
for(const ratio of ['4:5','1:1','2:3','3:2','9:16','16:9','4:3','5:4'])for(const captureRatio of captureRatios)for(const [vw,vh] of [[1920,1080],[640,480],[1080,1920],[4032,3024]])for(const resolution of [1200,1800,2400]){
 const cfg=normalizeConfig({ratio,resolution,captureRatio,count:4,slots:[{x:.02,y:.04,w:.47,h:.41,angle:35},{x:.52,y:.04,w:.44,h:.55,angle:-20},{x:.03,y:.51,w:.45,h:.42,angle:0},{x:.53,y:.63,w:.43,h:.29,angle:90}]});
 const raw=cropGeometry(vw,vh,captureRatio);
 for(let i=0;i<4;i++){
  const g=framingGeometry(cfg,i,raw.width,raw.height),{p,crop}=g;assert(crop.sx>=-1e-7&&crop.sy>=-1e-7);assert(Math.abs(crop.sw/crop.sh-p.w/p.h)<1e-9);assert(Math.abs(crop.sw+2*crop.sx-raw.width)<1e-7);assert(Math.abs(crop.sh+2*crop.sy-raw.height)<1e-7);assert(Math.abs(g.scaleX-g.scaleY)<1e-9);
  let actual;fit({drawImage:(...args)=>actual=args}, {width:raw.width,height:raw.height},0,0,p.w,p.h);assert.deepEqual(actual.slice(1,5),[crop.sx,crop.sy,crop.sw,crop.sh]);
  // Transform the slot's rotated local corners back into source camera pixels.
  const transforms=[];collageToCamera({translate:(x,y)=>transforms.push(['t',x,y]),scale:(x,y)=>transforms.push(['s',x,y]),rotate:a=>transforms.push(['r',a])},g);
  function map(x,y){for(const [kind,a,b] of transforms.toReversed()){if(kind==='t'){x+=a;y+=b;}else if(kind==='s'){x*=a;y*=b;}else{[x,y]=[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];}}return [x,y];}
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=p.cx+Math.cos(p.angle)*u*p.w/2-Math.sin(p.angle)*v*p.h/2,y=p.cy+Math.sin(p.angle)*u*p.w/2+Math.cos(p.angle)*v*p.h/2;const [px,py]=map(x,y);assert(Math.abs(px-(crop.sx+(u+1)*crop.sw/2))<1e-6);assert(Math.abs(py-(crop.sy+(v+1)*crop.sh/2))<1e-6);}
 }
}
assert.equal(framingGeometry(c,99,10,10),null);assert.equal(framingGeometry(c,0,0,10),null);
console.log('PASS: framing settings migration, exact shared crop, all capture/output ratios, 3,072 rotated slot projections');
