import { captionBox, logoSlot, moveBrand, scaleLogo, loadCaptionFont, captionFont } from './branding.js';
import { hitSlot, hitHandle, resizeSlot, handleCursor } from './geometry.js';
import { clamp, newConfig, normalizeConfig, makeSlots } from './settings.js';
import { render, layers, readFile } from './collage.js';
import { db } from './storage.js';
export function setupConfiguration(ctx) {
    const { $ } = ctx;
    let draft = null, selected = 0, bg = null, fg = null, logo = null, editTarget = 'photo', fontSeq = 0, layerSeq = 0, drag = null;
    const fields = ['count', 'layout', 'first', 'between', 'ratio', 'captureRatio', 'guideEnabled', 'guideMode', 'guideDark', 'guideBlur', 'guideOutline', 'guideForeground', 'resolution', 'camera', 'filter', 'mirror', 'fullscreen', 'removeBg', 'liveAI', 'maskThreshold', 'maskFeather', 'gesture', 'gestureHold', 'gestureConfidence', 'previewGestures', 'previewGestureHold', 'bgColor', 'bgFit', 'fgFit', 'opacity', 'borderColor', 'border', 'round', 'caption', 'textColor', 'textSize', 'textY', 'textX','textFont','textWeight','textItalic','textOutline','textOutlineColor','textShadow','logoX','logoY','logoSize','logoAngle','logoOpacity'];
    const nums = { previewGestureHold:[1,5], guideDark:[0,100], guideBlur:[0,40], maskThreshold: [20, 90], maskFeather: [0, 70], gestureHold: [1, 5], gestureConfidence: [50, 95], count: [1, 12], first: [1, 60], between: [1, 60], resolution: [1200, 2400], opacity: [0, 100], border: [0, 5], round: [0, 15], textSize: [1, 15], textY: [0, 100], textX:[0,100], textWeight:[400,800], textOutline:[0,2], logoX:[0,100], logoY:[0,100], logoSize:[1,100], logoAngle:[-180,180], logoOpacity:[0,100] };
    for (let i = 1; i <= 12; i++)
        $('count').add(new Option(i + ' photo' + (i === 1 ? '' : 's'), i));
    function redraw() { if(!draft)return; render($('design'), draft, [], true, [bg, fg, logo], selected, editTarget); const [a,b]=draft.ratio.split(':').map(Number); $('imageGuideSize').textContent=`${draft.resolution} × ${Math.round(draft.resolution*b/a)} px (${draft.ratio})`; const sample=$('fontSample');sample.style.font=captionFont({...draft,textSize:4},700);sample.style.color=draft.textColor;sample.textContent=draft.caption||'Your event caption'; }
    $('imageGuideToggle').onclick=()=>{const e=$('imageGuide');e.hidden=!e.hidden;$('imageGuideToggle').setAttribute('aria-expanded',String(!e.hidden));};
    function brandingUI(){for(const k of ['textX','textY','logoX','logoY','logoSize'])$(k).value=Math.round(draft[k]*10)/10; $('logoStatus').textContent=draft.logoData?'Logo uploaded':'No logo uploaded';}
    function refreshFont(){const seq=++fontSeq;loadCaptionFont(draft).then(()=>{if(seq===fontSeq&&ctx.view==='config')redraw();});}
    function chooseTarget(kind){editTarget=kind; $('editTarget').value=kind;drag=null;redraw();}
    $('editTarget').onchange=()=>chooseTarget($('editTarget').value);
    function slotUI() { if (!draft) return; if (!Array.isArray(draft.slots) || !draft.slots.length) { draft = normalizeConfig(draft); selected = 0; } selected = clamp(selected, 0, draft.slots.length - 1); let s = draft.slots[selected]; for (let k of ['x', 'y', 'w', 'h', 'angle'])
        $(k).value = Math.round(s[k] * (k === 'angle' ? 1 : 100) * 10) / 10; $('slots').replaceChildren(...draft.slots.map((_, i) => { let b = document.createElement('button'); b.textContent = i + 1; b.className = i === selected ? 'sel' : ''; b.onclick = () => { drag=null; editTarget='photo'; $('editTarget').value='photo'; selected = i; slotUI(); }; return b; })); redraw(); }
    async function loadLayers() { let seq = ++layerSeq; try {
        let imgs = await layers(draft);
        if (seq === layerSeq && ctx.view==='config') {
            [bg, fg, logo] = imgs; brandingUI();
            redraw();
        }
    }
    catch (e) {
        if(seq===layerSeq&&ctx.view==='config')$('configStatus').textContent = e.message;
    } }
    function syncFields() { for (let k of fields) {
        let e = $(k);
        if (e.type === 'checkbox')
            e.checked = draft[k];
        else {
            if (k === 'camera' && draft.camera && ![...e.options].some(o => o.value === draft.camera))
                e.add(new Option('Previously selected camera', draft.camera));
            e.value = draft[k];
        }
    } brandingUI(); slotUI(); loadLayers(); }
    function openConfig() { draft = normalizeConfig(ctx.cfg); selected = 0; drag = null; bg = fg = logo = null; editTarget='photo'; $('editTarget').value='photo'; ctx.show('config'); syncFields(); $('configStatus').textContent = 'Changes are applied when you save.'; }
    for (let k of fields) {
        $(k).addEventListener('change', () => { if (!draft)
            return; drag=null; let e = $(k), v = e.type === 'checkbox' ? e.checked : e.value; if (nums[k]) {
            v = clamp(v !== '' && Number.isFinite(Number(v)) ? Number(v) : nums[k][0], ...nums[k]);
            if (['count', 'first', 'between', 'resolution'].includes(k))
                v = Math.round(v);
            e.value = v;
        } let old = draft[k]; draft[k] = v; if (k === 'count' || k === 'layout') {
            if (k === 'layout' && v === 'custom') { }
            else if (draft.layout === 'custom') {
                let extra = makeSlots(v, 'grid');
                draft.slots = Array.from({ length: v }, (_, i) => draft.slots[i] || extra[i]);
            }
            else if (old !== v)
                draft.slots = makeSlots(draft.count, draft.layout);
        } if(k.startsWith('text')||k==='caption'){editTarget='caption';$('editTarget').value=editTarget;refreshFont();}else if(k.startsWith('logo')){editTarget='logo';$('editTarget').value=editTarget;}else if(k==='layout'||k==='count'){editTarget='photo';$('editTarget').value=editTarget;} slotUI(); });
    }
    $('caption').addEventListener('input',()=>{if(!draft)return;draft.caption=$('caption').value.slice(0,120);chooseTarget('caption');refreshFont();});
    function markCustom() { draft.layout = 'custom'; $('layout').value = 'custom'; }
    for (let k of ['x', 'y', 'w', 'h', 'angle'])
        $(k).onchange = () => { if(!draft)return; drag=null; editTarget='photo'; $('editTarget').value='photo'; let s = draft.slots[selected], v = Number($(k).value); if (!Number.isFinite(v))
            return slotUI(); s[k] = k === 'angle' ? clamp(v, -180, 180) : clamp(v / 100, k === 'w' || k === 'h' ? .05 : 0, k === 'x' || k === 'y' ? .95 : 1); s.w = clamp(s.w, .05, 1 - s.x); s.h = clamp(s.h, .05, 1 - s.y); markCustom(); slotUI(); };
    const dc = $('design');
    function point(e) { const r=dc.getBoundingClientRect(); return [(e.clientX-r.left)*dc.width/r.width,(e.clientY-r.top)*dc.height/r.height]; }
    function hit(x,y) {
        const W=dc.width,H=dc.height, r=dc.getBoundingClientRect(), tolerance=12*W/r.width;
        if(editTarget==='logo'){const s=logoSlot(draft,logo,W,H);if(!s)return null;const h=hitHandle(s,x,y,W,H,tolerance);return (h||hitSlot(s,x,y,W,H))?{kind:'logo',handle:h&&h.length===2?h:null,slot:s}:null;}
        if(editTarget==='caption'){const b=captionBox(dc.getContext('2d'),draft,W,H);return b&&x>=b.x-tolerance&&x<=b.x+b.w+tolerance&&y>=b.y-tolerance&&y<=b.y+b.h+tolerance?{kind:'caption'}:null;}
        const chosen=draft.slots[selected], handle=chosen&&hitHandle(chosen,x,y,W,H,tolerance);
        if(handle)return {i:selected,handle};
        for(let i=draft.slots.length-1;i>=0;i--){
            const s=draft.slots[i], h=hitHandle(s,x,y,W,H,tolerance);
            if(h||hitSlot(s,x,y,W,H))return {i,handle:h};
        }
        return null;
    }
    dc.onpointerdown=e=>{
        if(!draft||drag||e.button!==0)return;
        const [x,y]=point(e), target=hit(x,y);if(!target)return;
        e.preventDefault();if(target.kind){drag={pointerId:e.pointerId,x,y,kind:target.kind,handle:target.handle,slot:target.slot,config:{...draft},W:dc.width,H:dc.height};dc.setPointerCapture(e.pointerId);dc.style.cursor=target.handle?'nwse-resize':'grabbing';return;}selected=target.i;
        drag={pointerId:e.pointerId,x,y,slot:{...draft.slots[selected]},handle:target.handle,W:dc.width,H:dc.height};
        dc.setPointerCapture(e.pointerId);slotUI();
        dc.style.cursor=target.handle?handleCursor(drag.slot,target.handle):'grabbing';
    };
    dc.onpointermove=e=>{
        if(!draft)return;const [x,y]=point(e);
        if(!drag){const target=hit(x,y);dc.style.cursor=target?(target.handle?handleCursor(target.slot||draft.slots[target.i],target.handle):'grab'):'default';return;}
        if(e.pointerId!==drag.pointerId)return;
        if(dc.width!==drag.W||dc.height!==drag.H){drag=null;dc.style.cursor='default';return;}
        const dx=x-drag.x,dy=y-drag.y;
        if(!dx&&!dy&&!drag.moved)return;
        drag.moved=true;
        if(drag.kind){if(drag.kind==='logo'&&drag.handle)draft.logoSize=scaleLogo(drag.config,logo,x,y,drag.x,drag.y,drag.W,drag.H);else Object.assign(draft,moveBrand(drag.config,drag.kind,dx,dy,drag.W,drag.H));brandingUI();redraw();return;}
        const s=drag.slot;
        draft.slots[selected]=drag.handle?resizeSlot(s,drag.handle,dx,dy,drag.W,drag.H):{...s,x:clamp(s.x+dx/drag.W,0,1-s.w),y:clamp(s.y+dy/drag.H,0,1-s.h)};
        markCustom();slotUI();
    };
    dc.onpointerup=dc.onpointercancel=dc.onlostpointercapture=e=>{if(drag&&e.pointerId===drag.pointerId){drag=null;dc.style.cursor='default';}};
    dc.onpointerleave=()=>{if(!drag)dc.style.cursor='default';};
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(ctx.view==='config')redraw();}).observe(dc);
    let uploadSeq = { bgData: 0, fgData: 0, logoData:0 }, pendingUploads = 0;
    for (let [id, key] of [['bgFile', 'bgData'], ['fgFile', 'fgData'], ['logoFile','logoData']])
        $(id).onchange = async (e) => { let f = e.target.files[0], d = draft; e.target.value = ''; if (!f)
            return; if(key==='logoData'&&!['image/png','image/jpeg','image/webp'].includes(f.type)){ $('configStatus').textContent='Choose a PNG, JPEG or WebP logo.'; return; } let ticket = ++uploadSeq[key]; pendingUploads++; $('saveConfig').disabled = true; try {
            let data = await readFile(f);
            if (d !== draft || ctx.view !== 'config' || ticket !== uploadSeq[key])
                return;
            draft[key] = data; if(key==='logoData')chooseTarget('logo');
            await loadLayers();
        }
        catch (e) {
            $('configStatus').textContent = e.message;
        }
        finally {
            pendingUploads--;
            $('saveConfig').disabled = pendingUploads > 0;
        } };
    for (let [id, key] of [['clearBg', 'bgData'], ['clearFg', 'fgData'], ['clearLogo','logoData']])
        $(id).onclick = () => { uploadSeq[key]++; draft[key] = null; if(key==='logoData'){logo=null;brandingUI();redraw();} loadLayers(); };
    $('saveConfig').onclick = async () => { let snapshot = normalizeConfig(draft); ctx.cfg = snapshot; ctx.summary(); try {
        await db('settings', 'readwrite', s => s.put(snapshot, 'config'));
        $('configStatus').textContent = 'Configuration saved.';
    }
    catch {
        $('configStatus').textContent = 'Applied for this session only; browser storage unavailable.';
    } };
    $('resetConfig').onclick = () => { draft = newConfig(); drag = null; selected = 0; bg=fg=logo=null; editTarget='photo'; $('editTarget').value='photo'; syncFields(); $('configStatus').textContent = 'Defaults restored. Save to apply.'; };
    $('detect').onclick = async () => { let s; try {
        if (!navigator.mediaDevices?.getUserMedia)
            throw Error('Camera requires HTTPS or localhost.');
        s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        let list = await navigator.mediaDevices.enumerateDevices();
        if (ctx.view !== 'config')
            return;
        $('camera').replaceChildren(new Option('Default front camera', ''), ...list.filter(d => d.kind === 'videoinput').map((d, i) => new Option(d.label || 'Camera ' + (i + 1), d.deviceId)));
        $('camera').value = draft.camera;
        if ($('camera').selectedIndex < 0) {
            $('camera').value = '';
            draft.camera = '';
        }
        $('configStatus').textContent = 'Cameras detected.';
    }
    catch (e) {
        $('configStatus').textContent = e.message;
    }
    finally {
        s?.getTracks().forEach(t => t.stop());
    } };
    return { openConfig };
}
