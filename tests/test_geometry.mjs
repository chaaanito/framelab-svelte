import assert from 'node:assert/strict';
import {handles,slotHandle,hitHandle,hitSlot,resizeSlot,handleCursor} from '../src/lib/geometry.js';
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`), W=900,H=506;
const s={x:.3,y:.3,w:.3,h:.3,angle:0};
for(const angle of [0,25,90,-45,179])for(const h of handles){
 const slot={...s,angle}; const [x,y]=slotHandle(slot,h,W,H); assert.equal(hitHandle(slot,x,y,W,H,12),h);
 const opposite=h.replace(/[nsew]/g,k=>({n:'s',s:'n',e:'w',w:'e'})[k]);
 const [ox,oy]=slotHandle(slot,opposite,W,H); const cx=(slot.x+slot.w/2)*W,cy=(slot.y+slot.h/2)*H;
 const q=resizeSlot(slot,h,(x-cx)*.2,(y-cy)*.2,W,H);const [nx,ny]=slotHandle(q,opposite,W,H);
 near(ox,nx);near(oy,ny);assert(q.w>=.05&&q.h>=.05);assert(q.x>=0&&q.y>=0&&q.x+q.w<=1+1e-9&&q.y+q.h<=1+1e-9);assert.equal(q.angle,angle);
 assert(hitSlot(slot,cx,cy,W,H)); assert.equal(hitHandle(slot,cx,cy,W,H,12),null);
 for(const [dx,dy] of [[5000,5000],[-5000,-5000],[0,0]]){const z=resizeSlot(slot,h,dx,dy,W,H);assert(z.w>=.05-1e-9&&z.h>=.05-1e-9);assert(z.x>=0&&z.y>=0&&z.x+z.w<=1+1e-9&&z.y+z.h<=1+1e-9);}
}
let q=resizeSlot(s,'e',90,0,W,H);near(q.x,s.x);near(q.w,.4);near(q.h,s.h);
q=resizeSlot(s,'w',-90,0,W,H);near(q.x,.2);near(q.w,.4);
q=resizeSlot(s,'n',0,-H*.1,W,H);near(q.y,.2);near(q.h,.4);
q=resizeSlot(s,'s',0,H*.1,W,H);near(q.y,s.y);near(q.h,.4);
assert.equal(handleCursor(s,'e'),'ew-resize');assert.equal(handleCursor({...s,angle:90},'e'),'ns-resize');
console.log('PASS: all 8 resize handles, rotated hit tests, opposite-edge anchoring, size and bounds limits');
