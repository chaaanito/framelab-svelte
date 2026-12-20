import { createFramingGuide } from './framing-guide.js';
import { cameraConstraints, drawCapture, ratioValue, cropGeometry } from './camera-ratio.js';
import { normalizeConfig } from './settings.js';
import { render, fit, image, layers, readFile } from './collage.js';
import { db } from './storage.js';
import { createGestureFeedback, waitForGesture, gestureNames } from './gesture-feedback.js';
export function setupCapture(ctx) {
    const { $ } = ctx;
    const feedback = createGestureFeedback($);
    const guide = createFramingGuide($);
    let stream = null, run = 0;
    function stop() { guide.clear(); stopAI(); stream?.getTracks().forEach(t => t.stop()); stream = null; $('video').srcObject = null; }
    function exitFull() { if (document.fullscreenElement)
        document.exitFullscreen?.().catch(() => { }); }
    function cancel() { run++; stop(); exitFull(); $('flash').hidden = true; ctx.show('menu'); }
    function delay(ms) { return new Promise(r => setTimeout(r, ms)); }
    function alive(t) { if (run !== t)
        throw Error('Cancelled'); }
    function snap(c, max = 2400) {
        const v = $('video');
        if (!v.videoWidth || !v.videoHeight || !stream?.getVideoTracks().some(t => t.readyState === 'live')) throw Error('Camera stopped.');
        return drawCapture(document.createElement('canvas'),v,c.captureRatio,c.mirror,max);
    }
    function demoShot(i,c) {
        const p=document.createElement('canvas');
        const r=ratioValue(c.captureRatio,1200,900);p.width=Math.round(Math.min(1200,1200*r));p.height=Math.round(Math.min(1200,1200/r));
        const ctx=p.getContext('2d'),g=ctx.createLinearGradient(0,0,p.width,p.height);g.addColorStop(0,['#bd9af2','#efb692','#8bcac0','#98b6ec'][i%4]);g.addColorStop(1,'#342759');ctx.fillStyle=g;ctx.fillRect(0,0,p.width,p.height);ctx.fillStyle='#ffffffb0';ctx.font=`800 ${Math.min(p.width,p.height)*.11}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('DEMO '+(i+1),p.width/2,p.height/2);return p;
    }
    function frameRatio(c,v) { const g=v?.videoWidth&&v?.videoHeight?cropGeometry(v.videoWidth,v.videoHeight,c.captureRatio):null; $('cameraFrame').style.setProperty('--capture-aspect',String(g?g.width/g.height:ratioValue(c.captureRatio))); }
    $('video').onresize=()=>{if(stream&&session?.t===run){frameRatio(session.c,$('video'));guide.update();}};
    async function sequence(t, c, source) { let shots = []; for (let i = 0; i < c.count; i++) {
        alive(t);
        $('shotLabel').textContent = `Photo ${i + 1} of ${c.count}`;
        guide.update(i);
        $('shotProgress').textContent = `${i} captured · ${c.count - i} remaining`;
        $('cameraMessage').textContent = 'Get ready!';
        let seconds = i === 0 ? c.first : c.between, end = performance.now() + seconds * 1000;
        while (true) {
            alive(t);
            let left = Math.ceil((end - performance.now()) / 1000);
            if (left <= 0)
                break;
            $('number').textContent = left;
            await delay(Math.min(100, Math.max(1, end - performance.now())));
        }
        alive(t);
        $('number').textContent = '';
        $('cameraMessage').textContent = 'Smile!';
        shots.push(await source(i));
        alive(t);
        $('flash').hidden = false;
        await delay(220);
        alive(t);
        $('flash').hidden = true;
    } alive(t); await finish(t, c, shots); }
    let session = null, engine = null, previewTimer = null, manualGate = false;
    function stopAI() { clearInterval(previewTimer); previewTimer = null; try {
        engine?.close();
    }
    catch { } engine = null; manualGate = false; feedback.hide(); $('aiPreview').hidden = true; $('manualStart').hidden = $('skipAI').hidden = true; $('aiStatus').textContent = ''; }
    function startPreview(t, c, background) {
        if (!c.removeBg || !c.liveAI || !engine)
            return;
        const canvas = $('aiPreview');
        previewTimer = setInterval(() => {
            if (t !== run || !engine || $('video').readyState < 2)
                return;
            try {
                let raw = snap(c, 640), cut = engine.cut(raw);
                canvas.width = raw.width;
                canvas.height = raw.height;
                let ctx = canvas.getContext('2d');
                ctx.fillStyle = c.bgColor;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                if (background)
                    fit(ctx, background, 0, 0, canvas.width, canvas.height, c.bgFit);
                ctx.filter = c.filter;
                ctx.drawImage(cut, 0, 0);
                ctx.filter = 'none';
                canvas.hidden = false;
            }
            catch (e) {
                clearInterval(previewTimer);
                previewTimer = null;
                canvas.hidden = true;
                $('aiStatus').textContent = 'Live AI preview unavailable. Removal will be attempted on captured photos.';
            }
        }, 200);
    }
    async function waitGesture(t, c, mod) {
        manualGate = false;
        $('manualStart').hidden = false;
        $('cameraMessage').textContent = 'Show your ' + gestureNames[c.gesture];
        $('shotProgress').textContent = 'Waiting for gesture';
        $('aiStatus').textContent = '';
        feedback.show(c.gesture, c.gestureHold);
        const hold = new mod.GestureHold(c.gesture, c.gestureConfidence / 100, c.gestureHold * 1000);
        try {
            const reason = await waitForGesture({
                hold, isManual: () => manualGate, assertActive: () => alive(t),
                readFrame: () => {
                    if (!stream?.getVideoTracks().some(x => x.readyState === 'live')) throw Error('Camera stopped.');
                    const v = $('video');
                    return v.readyState >= 2 ? v : null;
                },
                recognize: (v, now) => engine.recognize(v, now),
                onUpdate: (progress, detected) => feedback.update(progress, detected),
                now: () => performance.now(), delay
            });
            alive(t);
            if (reason === 'gesture') {
                $('manualStart').hidden = true;
                $('cameraMessage').textContent = 'Gesture confirmed!';
                // Give guests a visible confirmation before the configured timer starts.
                await delay(300);
                alive(t);
            }
        }
        finally {
            if (t === run) {
                feedback.hide();
                $('manualStart').hidden = true;
            }
        }
        alive(t);
        $('aiStatus').textContent = 'Countdown started. Remaining photos are automatic.';
    }
    $('manualStart').onclick = () => { manualGate = true; };
    async function runCamera(t, c) {
        try {
            if (c.removeBg || c.gesture !== 'off') {
                $('cameraMessage').textContent = 'Loading lightweight AI…';
                $('aiStatus').textContent = 'AI runs locally on this device.';
                // Python serves the AI engine at runtime, outside the Vite bundle.
                const engineUrl = new URL('/ai/engine.mjs', window.location.origin).href;
                const mod = await import(/* @vite-ignore */ engineUrl);
                alive(t);
                let loaded = await mod.createEngine(c);
                if (t !== run) {
                    loaded.close();
                    return;
                }
                engine = loaded;
                if (c.removeBg && c.liveAI) {
                    let background = await image(c.bgData);
                    alive(t);
                    startPreview(t, c, background);
                }
                if (c.gesture !== 'off')
                    await waitGesture(t, c, mod);
                else
                    $('aiStatus').textContent = 'Background removal enabled.';
            }
            await sequence(t, c, () => { let raw = snap(c); return c.removeBg ? engine.cut(raw) : raw; });
        }
        catch (e) {
            if (t !== run)
                return;
            stopAI();
            $('number').textContent = '';
            $('flash').hidden = true;
            if (stream?.getVideoTracks().some(x => x.readyState === 'live') && (c.removeBg || c.gesture !== 'off')) {
                $('cameraMessage').textContent = 'AI could not complete this session.';
                $('aiStatus').textContent = 'Restart with the original background and automatic timer, or cancel. ' + (e.message || '');
                $('skipAI').hidden = false;
            }
            else {
                stop();
                $('cameraMessage').textContent = e.message || 'Camera unavailable';
                $('demo').hidden = $('importLabel').hidden = false;
            }
        }
    }
    $('skipAI').onclick = () => { if (!session || session.t !== run)
        return; let { t, c } = session; $('skipAI').hidden = true; $('aiStatus').textContent = 'AI disabled for this session. Original background will be kept.'; runCamera(t, { ...c, removeBg: false, gesture: 'off' }); };
    async function start() { let t = ++run, c = normalizeConfig(ctx.cfg); stop(); session = { t, c }; ctx.show('capture'); frameRatio(c); $('number').textContent = ''; $('shotLabel').textContent = `Photo 1 of ${c.count}`; $('shotProgress').textContent = 'Getting ready'; $('cameraMessage').textContent = 'Starting camera…'; $('demo').hidden = $('importLabel').hidden = true; $('video').style.transform = c.mirror ? 'scaleX(-1)' : 'none'; $('video').style.filter = c.filter; if (c.fullscreen && !document.fullscreenElement)
        document.documentElement.requestFullscreen?.().catch(() => { }); try {
        if (!navigator.mediaDevices?.getUserMedia)
            throw Error('Camera requires HTTPS or localhost.');
        let s = await navigator.mediaDevices.getUserMedia({ video: cameraConstraints(c), audio: false });
        if (t !== run) {
            s.getTracks().forEach(x => x.stop());
            return;
        }
        stream = s;
        $('video').srcObject = s;
        await $('video').play();
        alive(t);
        frameRatio(c,$('video'));
        await guide.prepare(c,$('video'));
        alive(t);
        await runCamera(t, c);
    }
    catch (e) {
        if (t !== run)
            return;
        stop();
        $('number').textContent = '';
        $('cameraMessage').textContent = e.message || 'Camera unavailable';
        $('aiStatus').textContent = 'Demo and imported photos do not use camera AI.';
        $('demo').hidden = $('importLabel').hidden = false;
    } }
    $('demo').onclick = async () => { let { t, c } = session; if (t !== run)
        return; $('demo').hidden = $('importLabel').hidden = true; try {
        await sequence(t, { ...c, removeBg: false, gesture: 'off' }, i => demoShot(i,c));
    }
    catch (e) {
        if (t === run) {
            $('cameraMessage').textContent = e.message;
            $('demo').hidden = $('importLabel').hidden = false;
        }
    } };
    $('importPhotos').onchange = async (e) => { let files = [...e.target.files]; e.target.value = ''; let { t, c } = session; if (files.length !== c.count) {
        $('cameraMessage').textContent = `Select exactly ${c.count} images.`;
        return;
    } $('demo').hidden = $('importLabel').hidden = true; try {
        let shots = await Promise.all(files.map(async (f) => image(await readFile(f))));
        alive(t);
        await finish(t, c, shots);
    }
    catch (e) {
        if (t === run) {
            $('cameraMessage').textContent = e.message;
            $('demo').hidden = $('importLabel').hidden = false;
        }
    } };
    function blobOf(canvas) { return new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(Error('Could not export collage')), 'image/png')); }
    function localId() { return globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2); }
    async function finish(t, c, shots) { const live = !!stream?.getVideoTracks().some(x=>x.readyState === 'live'); stop(); $('number').textContent = ''; $('cameraMessage').textContent = 'Creating your collage…'; let imgs = await layers(c); alive(t); let canvas = document.createElement('canvas'); render(canvas, c, shots, false, imgs); let blob = await blobOf(canvas); alive(t); let r = { id: localId(), created: Date.now(), blob, server: null }; if(!live || !c.previewGestures) exitFull(); ctx.gallery.add(r, live ? c : null); try {
        await db('gallery', 'readwrite', s => s.put(r));
    }
    catch {
        if (ctx.gallery.isCurrent(r))
            $('qrNote').textContent = 'Local storage unavailable. Download your photo to keep it.';
    } await ctx.gallery.saveServer(r); }
    return { start, cancel, dispose() { run++; stop(); $('video').onresize=null; } };
}
