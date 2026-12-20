// Exercise the actual configuration controller against the screen's element IDs.
// This is a DOM-contract test, not a compiled Svelte/browser test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setupConfiguration} from '../src/lib/configuration.js';
const noop=()=>{};
const canvasContext=new Proxy({}, {get: (t,k)=>k in t?t[k]:noop});
class Element {
  constructor(type=''){this.type=type;this.value='';this.options=[];this.children=[];this.listeners={};this.style={};}
  add(o){this.options.push(o);}
  addEventListener(k,f){this.listeners[k]=f;}
  replaceChildren(...children){this.children=children;}
  getContext(){return canvasContext;}
  getBoundingClientRect(){return {left:0,top:0,width:this.width/2,height:this.height/2};}
  setPointerCapture(){}
}
globalThis.Option=class {constructor(text,value){this.text=text;this.value=value;}};
globalThis.document={createElement:()=>new Element()};
const markup=readFileSync(new URL('../src/components/Configuration.svelte',import.meta.url),'utf8');
const elements=new Map();
for(const m of markup.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)) elements.set(m[1],new Element(/type="checkbox"/.test(m[0])?'checkbox':''));
const $=id=>{assert(elements.has(id),`Missing component element ${id}`);return elements.get(id);};
const ctx={$,cfg:undefined,view:'menu',show(v){this.view=v;},summary:noop};
const config=setupConfiguration(ctx);
for(const saved of [undefined,{}, {count:4,slots:[]}, {count:4,slots:[null,null,null,null]}, {count:6,layout:'strip',slots:[]}]) {
  ctx.cfg=saved;config.openConfig();assert.equal(ctx.view,'config');assert.equal($('slots').children.length,saved?.count||4);assert(Number.isFinite(Number($('x').value)));assert(Number($('w').value)>0);
}
$('count').value='8';$('count').listeners.change();assert.equal($('slots').children.length,8);
$('layout').value='custom';$('layout').listeners.change();$('x').value='20';$('x').onchange();assert.equal(Number($('x').value),20);
await $('saveConfig').onclick();assert.equal(ctx.cfg.slots[0].x,.2);assert.equal(ctx.cfg.slots.length,8);
ctx.view='menu';config.openConfig();assert.equal(Number($('x').value),20);
$('resetConfig').onclick();assert.equal($('slots').children.length,4);await $('saveConfig').onclick();assert.equal(ctx.cfg.count,4);assert.equal(ctx.cfg.slots.length,4);
console.log('PASS: configuration controller opens fresh/invalid records, edits, saves, reopens and resets');

const dc=$('design');
const event=(x,y)=>({clientX:x*dc.width/2,clientY:y*dc.height/2,pointerId:1,button:0,preventDefault:noop});
const px=Number($('x').value)/100,py=Number($('y').value)/100,pw=Number($('w').value)/100,ph=Number($('h').value)/100;
dc.onpointerdown(event(px+pw,py+ph/2));dc.onpointermove(event(px+pw+.08,py+ph/2));
assert(Math.abs(Number($('w').value)/100-pw-.08)<.002);dc.onpointermove(event(px+pw,py+ph/2));assert(Math.abs(Number($('w').value)/100-pw)<.002);
dc.onpointermove(event(px+pw+.06,py+ph/2));dc.onpointerup(event(px+pw+.06,py+ph/2));
$('captureRatio').value='16:9';$('captureRatio').listeners.change();$('ratio').value='4:3';$('ratio').listeners.change();
await $('saveConfig').onclick();assert.equal(ctx.cfg.captureRatio,'16:9');assert.equal(ctx.cfg.ratio,'4:3');assert.equal(ctx.cfg.layout,'custom');
assert(Math.abs(ctx.cfg.slots[0].w-pw-.06)<.002);config.openConfig();assert.equal($('captureRatio').value,'16:9');assert.equal($('ratio').value,'4:3');
console.log('PASS: pointer resize, returning to origin, custom layout persistence and independent aspect ratios');

// Simulate decoded logo and verify direct pointer edits, save and reopening.
globalThis.Image=class{constructor(){this.naturalWidth=400;this.naturalHeight=200;}set src(v){queueMicrotask(()=>this.onload());}};
ctx.cfg={...ctx.cfg,logoData:'data:image/png;base64,AA==',logoX:50,logoY:20,logoSize:20};config.openConfig();await new Promise(r=>setTimeout(r,0));
$('editTarget').value='logo';$('editTarget').onchange();dc.onpointerdown(event(.5,.2));dc.onpointermove(event(.6,.3));dc.onpointerup(event(.6,.3));assert.equal(Number($('logoX').value),60);assert.equal(Number($('logoY').value),30);
const w=.2,h=.2*dc.width/dc.height/2;dc.onpointerdown(event(.6+w/2,.3+h/2));dc.onpointermove(event(.6+w,.3+h));dc.onpointerup(event(.6+w,.3+h));assert(Math.abs(Number($('logoSize').value)-40)<.2);
$('caption').value='Sugar Rush';$('caption').listeners.input();$('textFont').value='fredoka';$('textFont').listeners.change();$('textWeight').value='700';$('textWeight').listeners.change();
$('textX').value='50';$('textX').listeners.change();$('textY').value='80';$('textY').listeners.change();dc.onpointerdown(event(.5,.8));dc.onpointermove(event(.55,.7));dc.onpointerup(event(.55,.7));assert.equal(Number($('textX').value),55);assert.equal(Number($('textY').value),70);
await $('saveConfig').onclick();assert.equal(ctx.cfg.textFont,'fredoka');assert.equal(ctx.cfg.textWeight,700);assert.equal(ctx.cfg.logoX,60);assert.equal(ctx.cfg.caption,'Sugar Rush');config.openConfig();assert.equal(Number($('logoSize').value),40);assert.equal($('caption').value,'Sugar Rush');$('clearLogo').onclick();await $('saveConfig').onclick();assert.equal(ctx.cfg.logoData,null);
console.log('PASS: configuration logo dragging/scaling, caption dragging, style edits, persistence and removal');
$('ratio').value='3:2';$('ratio').listeners.change();$('resolution').value='1800';$('resolution').listeners.change();assert.equal($('imageGuideSize').textContent,'1800 × 1200 px (3:2)');
$('ratio').value='9:16';$('ratio').listeners.change();assert.equal($('imageGuideSize').textContent,'1800 × 3200 px (9:16)');
console.log('PASS: dynamic image-size guide follows collage output settings');
$('guideEnabled').checked=false;$('guideEnabled').listeners.change();$('guideMode').value='blur';$('guideMode').listeners.change();$('guideDark').value='42';$('guideDark').listeners.change();$('guideBlur').value='12';$('guideBlur').listeners.change();$('guideForeground').checked=false;$('guideForeground').listeners.change();
await $('saveConfig').onclick();config.openConfig();assert.equal($('guideEnabled').checked,false);assert.equal($('guideMode').value,'blur');assert.equal(Number($('guideDark').value),42);assert.equal(Number($('guideBlur').value),12);assert.equal($('guideForeground').checked,false);
console.log('PASS: framing guide controls persist and reopen');
$('previewGestures').checked=false;$('previewGestures').listeners.change();$('previewGestureHold').value='3.5';$('previewGestureHold').listeners.change();await $('saveConfig').onclick();config.openConfig();assert.equal($('previewGestures').checked,false);assert.equal(Number($('previewGestureHold').value),3.5);console.log('PASS: results gesture settings persist');
