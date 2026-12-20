import { PreviewGestureGate, previewCommands } from './preview-gesture.js';

// Separate camera/model lifecycle for the results screen. No frames are saved.
export function setupPreviewControls(ctx, options={}) {
    const {$}=ctx, video=$('previewVideo');
    const getMedia=options.getMedia|| (constraints=>navigator.mediaDevices.getUserMedia(constraints));
    const load=options.load|| (async()=>{const url=new URL('/ai/engine.mjs',window.location.origin).href;return import(/* @vite-ignore */ url);});
    const now=options.now||(()=>performance.now());
    const schedule=options.schedule||((fn)=>setInterval(fn,120));
    const unschedule=options.unschedule||clearInterval;
    let config=null, stream=null, engine=null, timer=null, token=0, active=false, paused=false;
    function paint(state) {
        const p=Math.floor(state.progress*100), cmd=previewCommands[state.target];
        $('previewGestureProgress').value=p;
        $('previewGesturePercent').textContent=p+'%';
        const message=state.phase==='confirmed'?`${cmd.icon} ${cmd.label} — lower your hand to confirm`:state.phase==='holding'?`${cmd.icon} Hold steady · ${cmd.label}`:state.phase==='arming'?'Lower your hand to get ready…':'Show a gesture to continue';
        if($('previewGestureState').textContent!==message)$('previewGestureState').textContent=message;
        $('previewGestureFeedback').dataset.phase=state.phase;
    }
    function release() {
        token++; if(timer!==null)unschedule(timer);timer=null;
        try{engine?.close();}catch{}engine=null;
        stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
        $('previewCameraBox').hidden=true;active=false;
        $('previewGestureProgress').value=0;$('previewGesturePercent').textContent='0%';$('previewGestureFeedback').dataset.phase='arming';
    }
    function stop(){release();config=null;paused=false;$('previewGesturePanel').hidden=true;}
    function fail(message){release();$('previewGestureState').textContent=message;$('previewGestureToggle').textContent='Enable hands-free controls';}
    async function begin(c) {
        release();config=c;paused=false;const t=token;
        $('previewGesturePanel').hidden=false;$('previewGestureToggle').textContent='Pause hands-free controls';
        $('previewGestureState').textContent='Starting hands-free camera…';
        if(document.hidden){paused=true;fail('Camera paused while this tab is hidden.');return;}
        active=true;
        const valid=()=>t===token&&ctx.view==='preview'&&!paused;
        try {
            const s=await getMedia({video:{width:{ideal:640},height:{ideal:480},...(c.camera?{deviceId:{exact:c.camera}}:{facingMode:{ideal:'user'}})},audio:false});
            if(!valid()){s.getTracks().forEach(x=>x.stop());return;}
            stream=s;video.srcObject=s;video.style.transform=c.mirror?'scaleX(-1)':'none';
            await video.play();if(!valid())return;
            $('previewCameraBox').hidden=false;
            $('previewGestureState').textContent='Loading gesture recognition…';
            const mod=await load();if(!valid())return;
            // Gesture-only engine: no segmentation or additional AI model.
            const loaded=await mod.createEngine({...c,removeBg:false,gesture:'Victory'});
            if(!valid()){loaded.close();return;}engine=loaded;
            const gate=new PreviewGestureGate({holdMs:c.previewGestureHold*1000,confidence:c.gestureConfidence/100});
            let lastFrame=null,lastFresh=now();paint({phase:'arming',progress:0});
            timer=schedule(()=>{
                if(!valid())return;
                try{
                    if(!stream.getVideoTracks().some(x=>x.readyState==='live'))throw Error('Camera stopped');
                    const time=now();
                    if(video.readyState<2||video.currentTime===lastFrame){if(time-lastFresh>600){gate.reset();paint({phase:'arming',progress:0});}return;}
                    lastFrame=video.currentTime;lastFresh=time;
                    const result=gate.step((engine.recognizeHands||engine.recognize)(video,time),time);paint(result);
                    if(result.action==='qr'){
                        if(!ctx.gallery.toggleQR())$('previewGestureState').textContent='QR not ready. Scan when it appears, or use Download PNG.';
                    }else if(result.action==='again'){ctx.capture.start();}
                    else if(result.action==='home'){ctx.show('menu');}
                }catch(e){if(valid())fail('Gesture recognition unavailable. Buttons and QR still work.');}
            });
        }catch(e){if(valid())fail('Hands-free camera unavailable. Buttons and QR still work.');}
    }
    $('previewGestureToggle').onclick=()=>{if(!config||ctx.view!=='preview')return;if(active){paused=true;release();$('previewGestureState').textContent='Hands-free controls paused.';$('previewGestureToggle').textContent='Enable hands-free controls';}else begin(config);};
    function visibility(){if(document.hidden&&config&&ctx.view==='preview'&&active){paused=true;release();$('previewGestureState').textContent='Camera paused while this tab is hidden.';$('previewGestureToggle').textContent='Enable hands-free controls';}}
    document.addEventListener('visibilitychange',visibility);
    return {start(c){stop();if(c.previewGestures)begin(c);},stop,dispose(){stop();document.removeEventListener('visibilitychange',visibility);}};
}
