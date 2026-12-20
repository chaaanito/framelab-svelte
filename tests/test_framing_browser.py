"""Optional real Chromium canvas/controller checks (requires Python Playwright + Chromium).
Uses inlined local source modules and a synthetic camera; no network or physical webcam.
Run: python tests/test_framing_browser.py
"""
import os,re,base64
from functools import lru_cache
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
# Use the actual static Capture component markup, with the Svelte visibility binding removed.
markup=(ROOT/'src/components/Capture.svelte').read_text().split('</script>',1)[1]
markup=re.sub(r"hidden=\{\$screen !== 'capture'\}", '', markup)
html='<!doctype html><meta charset="utf-8"><style>'+(ROOT/'src/app.css').read_text()+'</style>'+markup+'<div id="qrNote"></div>'
@lru_cache(None)
def module_url(path):
    source=path.read_text()
    source=re.sub(r"(from\s+['\"])(\./[^'\"]+)(['\"])",lambda m:m[1]+module_url((path.parent/m[2]).resolve())+m[3],source)
    return 'data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],timeout=8000)
    page=browser.new_page(viewport={'width':960,'height':720})
    errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.set_content(html,timeout=5000)
    script='''async()=>{
      const {newConfig,normalizeConfig}=await import('/src/lib/settings.js');
      const {framingGeometry}=await import('/src/lib/framing-geometry.js');
      const {buildMask,drawObstructions,paintGuide,createFramingGuide}=await import('/src/lib/framing-guide.js');
      const {render}=await import('/src/lib/collage.js');
      const $=id=>document.getElementById(id), C=()=>document.createElement('canvas');
      const pixel=(c,x,y)=>Array.from(c.getContext('2d').getImageData(Math.round(x),Math.round(y),1,1).data);
      const check=(v,msg)=>{if(!v)throw Error(msg)};
      const c=normalizeConfig({...newConfig(),count:2,resolution:1200,ratio:'3:2',round:0,border:0,caption:'',guideOutline:false,guideMode:'dark',guideDark:60,slots:[{x:.1,y:.1,w:.8,h:.675,angle:0},{x:.02,y:.90,w:.1,h:.08,angle:0}]});
      const mask=C(),guide=C(),obs=C(), g=framingGeometry(c,0,800,600);
      buildMask(mask,g);check(pixel(mask,400,30)[3]===255,'top crop');check(pixel(mask,400,300)[3]===0,'clear center');check(pixel(mask,400,580)[3]===255,'bottom crop');
      const overlay=C();overlay.width=1200;overlay.height=800;let q=overlay.getContext('2d');q.fillStyle='#ff0000';q.fillRect(570,330,60,30);
      drawObstructions(obs,c,0,[null,overlay,null]);paintGuide(guide,mask,g,c,obs);
      check(pixel(guide,400,300)[0]===255,'projected red foreground center');check(pixel(guide,200,300)[3]===0,'clear area around foreground');check(pixel(guide,400,25)[3]===153,'correct dark opacity');
      // Inverse rotation: a logo/foreground at a known local slot coordinate must
      // land at that exact source position; final export must match the same marker.
      const rot=normalizeConfig({...c,slots:[{x:.25,y:.25,w:.5,h:.4,angle:38},c.slots[1]]});
      const rg=framingGeometry(rot,0,800,600),p=rg.p;
      q.clearRect(0,0,1200,800);let u=p.w*.21,v=-p.h*.14;
      const x=p.cx+u*Math.cos(p.angle)-v*Math.sin(p.angle),y=p.cy+u*Math.sin(p.angle)+v*Math.cos(p.angle);
      q.fillRect(x-9,y-9,18,18);buildMask(mask,rg);drawObstructions(obs,rot,0,[null,overlay,null]);paintGuide(guide,mask,rg,rot,obs);
      const px=rg.crop.sx+rg.crop.sw*(.5+u/p.w),py=rg.crop.sy+rg.crop.sh*(.5+v/p.h);
      check(pixel(guide,px,py)[0]===255&&pixel(guide,px,py)[3]===255,'rotated projection');
      const raw=C();raw.width=800;raw.height=600;raw.getContext('2d').fillStyle='#00aa66';raw.getContext('2d').fillRect(0,0,800,600);
      const final=C();render(final,rot,[raw,raw],false,[null,overlay,null]);check(pixel(final,x,y)[0]===255,'same marker in final output');
      const rounded={...rot,round:8};const rr=framingGeometry(rounded,0,800,600);buildMask(mask,rr);check(pixel(mask,rr.crop.sx+2,rr.crop.sy+2)[3]===255,'rounded corner excluded');
      const edge={...c,slots:[{x:0,y:0,w:.5,h:.5,angle:45},c.slots[1]]};const eg=framingGeometry(edge,0,800,600);buildMask(mask,eg);check(pixel(mask,eg.crop.sx+2,eg.crop.sy+2)[3]===255,'rotated output boundary excluded');
      const overlap={...c,slots:[c.slots[0],{x:.45,y:.35,w:.3,h:.3,angle:0}]};const og=framingGeometry(overlap,0,800,600);buildMask(mask,og);drawObstructions(obs,overlap,0,[null,null,null]);paintGuide(guide,mask,og,overlap,obs);check(pixel(guide,400,300)[3]>0,'later photo warning');
      const controller=createFramingGuide($);const video={videoWidth:800,videoHeight:600};await controller.prepare({...c,guideMode:'both'},video);check(!$('framingGuide').hidden,'first guide shown');if(CSS.supports('backdrop-filter','blur(2px)')&&CSS.supports('mask-image','url("x")')){check(!$('framingBlur').hidden,'blur shown');check(getComputedStyle($('framingBlur')).backdropFilter==='blur(8px)','configured blur');check(getComputedStyle($('framingBlur')).maskImage.startsWith('url('),'blur mask attached');}const before=$('framingGuide').toDataURL();controller.update(1);check(before!==$('framingGuide').toDataURL(),'guide changes to next slot');controller.clear();check($('framingGuide').hidden&&$('framingBlur').hidden&&$('framingHint').hidden,'cleanup');await controller.prepare({...c,guideEnabled:false},video);check($('framingGuide').hidden,'disabled guide');controller.clear();
      // Full capture controller with a real browser canvas-backed media stream.
      const {setupCapture}=await import('/src/lib/capture.js');
      const source=C();source.width=640;source.height=480;const sc=source.getContext('2d');const paint=()=>{sc.fillStyle='#00aa66';sc.fillRect(0,0,320,480);sc.fillStyle='#2244dd';sc.fillRect(320,0,320,480);};paint();
      const stream=source.captureStream(20);const tick=setInterval(paint,40);
      if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{},configurable:true});
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>stream});
      const cfg=normalizeConfig({...c,first:1,between:1,fullscreen:false,removeBg:false,guideForeground:false,guideMode:'dark',guideOutline:false});
      let record=null;let view='menu';const ctx={$,cfg,show:v=>view=v,gallery:{add:r=>record=r,isCurrent:()=>true,saveServer:async()=>{}}};
      const capture=setupCapture(ctx);const start=capture.start();
      const wait=async f=>{for(let i=0;i<120;i++){if(f())return;await new Promise(r=>setTimeout(r,40))}throw Error('timeout waiting for capture')};
      await wait(()=>$('shotLabel').textContent==='Photo 1 of 2'&&!$('framingGuide').hidden&&$('number').textContent==='1');const a=$('framingGuide').toDataURL();
      await wait(()=>$('shotLabel').textContent==='Photo 2 of 2'&&$('number').textContent==='1');check(a!==$('framingGuide').toDataURL(),'automatic per-shot guide change');
      await start;clearInterval(tick);check(record?.blob?.type==='image/png','final PNG saved');check($('framingGuide').hidden,'guide hidden after capture');
      const bitmap=await createImageBitmap(record.blob);const exported=C();exported.width=bitmap.width;exported.height=bitmap.height;exported.getContext('2d').drawImage(bitmap,0,0);const left=pixel(exported,360,350),right=pixel(exported,840,350);check(Math.abs(left[2]-221)<10&&Math.abs(right[1]-170)<10&&right[0]<10,'mirrored photo, no guide burned into saved photo');bitmap.close();capture.dispose();
      return 'PASS: real Chromium mask pixels, crop/rounding, rotated projection, layer overlap, mode/cleanup, automatic two-shot capture and clean PNG export';
    }'''
    script=re.sub(r"import\('(/src/[^']+)'\)",lambda m:"import('"+module_url((ROOT/m[1].lstrip('/')).resolve())+"')",script)
    result=page.evaluate(script)
    print(result);assert not errors,errors
    browser.close()
