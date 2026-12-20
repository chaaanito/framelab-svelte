import assert from 'node:assert/strict';
import {newConfig,makeSlots,copy} from '../src/lib/settings.js';
const d=newConfig();assert.equal(d.count,4);assert.equal(d.slots.length,4);
for(let n=1;n<=12;n++)for(const layout of ['grid','strip','horizontal']){
  const slots=makeSlots(n,layout);assert.equal(slots.length,n);
  for(const s of slots){assert(s.x>=0&&s.y>=0&&s.w>0&&s.h>0);assert(s.x+s.w<=1&&s.y+s.h<=1);}
}
const c=copy(d);c.slots[0].x=0;assert.notEqual(d.slots[0].x,0);
console.log('PASS: default settings, all 36 preset layouts and independent configuration snapshots');

const {normalizeConfig}=await import('../src/lib/settings.js');
for(const saved of [undefined,null,{},[],{slots:[]},{count:0,slots:[]},{count:4,slots:[null,{},null,null]},{count:NaN,slots:null},{count:12,slots:[null]}]){
  const c=normalizeConfig(saved);assert(c.count>=1&&c.count<=12);assert.equal(c.slots.length,c.count);
  for(const s of c.slots)assert(['x','y','w','h','angle'].every(k=>Number.isFinite(s[k])));
}
assert.deepEqual(normalizeConfig(undefined),newConfig());
const custom={...newConfig(),layout:'custom',first:8,slots:makeSlots(4,'grid')};
custom.slots[0]={x:.2,y:.3,w:.4,h:.5,angle:25};
assert.deepEqual(normalizeConfig(custom),custom);
const old=normalizeConfig({count:6,layout:'strip',first:7,slots:[]});assert.equal(old.slots.length,6);assert.equal(old.first,7);assert.deepEqual(old.slots,makeSlots(6,'strip'));
const repaired=normalizeConfig({...custom,slots:[custom.slots[0],null]});assert.deepEqual(repaired.slots[0],custom.slots[0]);assert.equal(repaired.slots.length,4);
console.log('PASS: fresh storage, invalid records, legacy layouts and valid custom settings');
