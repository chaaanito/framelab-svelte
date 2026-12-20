"""Actual Chromium DOM/canvas and synthetic stream; no physical camera or AI model.
Run: python tests/test_preview_browser.py (Python Playwright + Chromium)."""
from pathlib import Path
from functools import lru_cache
import re,base64,os,io
import qrcode
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
markup=(ROOT/'src/components/Preview.svelte').read_text().split('</script>',1)[1].replace("hidden={$screen !== 'preview'}",'')
html='<!doctype html><meta charset=utf-8><style>'+(ROOT/'src/app.css').read_text()+'</style><header>FrameLab</header>'+markup+'<div id="galleryItems"></div><div id="galleryEmpty"></div>'
@lru_cache(None)
def module_url(path):
    s=path.read_text();s=re.sub(r"(from\s+['\"])(\./[^'\"]+)(['\"])",lambda m:m[1]+module_url((path.parent/m[2]).resolve())+m[3],s)
    return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html)
    qr=io.BytesIO();qrcode.make('http://localhost:8080/download/test').save(qr,format='PNG')
    qr_data='data:image/png;base64,'+base64.b64encode(qr.getvalue()).decode()
    script='''async()=>{
      const {setupGallery}=await import('/src/lib/gallery.js'),{setupPreviewControls}=await import('/src/lib/preview-controls.js');
      const $=id=>document.getElementById(id),check=(v,m)=>{if(!v)throw Error(m)},sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const c=document.createElement('canvas');c.width=640;c.height=480;let g=c.getContext('2d');g.fillStyle='#aabbee';g.fillRect(0,0,640,480);const stream=c.captureStream(20);let k=0;const paint=setInterval(()=>{g.fillStyle=k++%2?'#aabbee':'#aabbef';g.fillRect(0,0,640,480)},30);
      let gesture=[],clock=0,timer,action=null;const ctx={$,view:'preview',show(v){if(this.view==='preview'&&v!=='preview')this.previewControls.stop();this.view=v;},capture:{start(){action='again';ctx.show('capture');}}};
      ctx.gallery=setupGallery(ctx);ctx.previewControls=setupPreviewControls(ctx,{getMedia:async()=>stream,load:async()=>({createEngine:async()=>({recognizeHands:()=>gesture,close(){}})}),now:()=>clock,schedule:f=>(timer=f,1),unschedule:()=>timer=null});
      const data='QR_DATA';let blob=await new Promise(r=>c.toBlob(r));
      ctx.gallery.add({id:'test',created:Date.now(),blob,server:{id:'test',downloadUrl:'http://localhost:8080/download/test',qrUrl:data,publicBaseConfigured:true}},{previewGestures:true,previewGestureHold:1,gestureConfidence:75,mirror:true});
      for(let i=0;i<100&&!timer;i++)await sleep(30);check(!!timer,'controller starts');await $('qr').decode();check(!$('qr').hidden,'QR immediately shown');
      // Fresh video frames are required even under virtual gesture time.
      const feed=async(g,n)=>{gesture=g;for(let i=0;i<n;i++){await sleep(45);clock+=120;timer?.();}};
      await feed([],30);await feed([{categoryName:'Victory',score:.99}],10);check($('previewGestureProgress').value===100,'hold complete');check(! $('preview').classList.contains('qrExpanded'),'no action before release');await feed([],7);check($('preview').classList.contains('qrExpanded'),'gesture enlarges real QR');check($('qr').getBoundingClientRect().width>260,'large QR');$('zoomQR').click();check(!$('preview').classList.contains('qrExpanded'),'manual restore');
      await feed([],30);await feed([{categoryName:'Thumb_Up',score:.99}],10);await feed([],7);check(action==='again','hands-free next');check(stream.getVideoTracks()[0].readyState==='ended','camera released on navigation');check($('previewGesturePanel').hidden,'panel closed');clearInterval(paint);ctx.previewControls.dispose();ctx.gallery.dispose();return 'PASS: Chromium results markup, synthetic camera, release confirmation, QR expansion, manual restore, next session and camera cleanup';
    }'''
    script=re.sub(r"import\('(/src/[^']+)'\)",lambda m:"import('"+module_url((ROOT/m[1].lstrip('/')).resolve())+"')",script)
    print(page.evaluate(script.replace('QR_DATA',qr_data)));assert not errors,errors;browser.close()
