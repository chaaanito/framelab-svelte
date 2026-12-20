import { cropGeometry } from './camera-ratio.js';
import { framingGeometry, collageToCamera, slotPath, slotPixels, outputSize } from './framing-geometry.js';
import { image, drawTopLayers } from './collage.js';
import { loadCaptionFont } from './branding.js';

// The safe area is the actual slot clip intersected with the output canvas.
// Build the inverse mask independently of camera frames (no inference needed).
export function buildMask(canvas,g) {
    canvas.width=g.iw;canvas.height=g.ih;
    const q=canvas.getContext('2d'),{W,H,p}=g;
    q.fillStyle='#000';q.fillRect(0,0,g.iw,g.ih);
    q.save();collageToCamera(q,g);q.beginPath();q.rect(0,0,W,H);q.clip();
    slotPath(q,p);q.globalCompositeOperation='destination-out';q.fill();q.restore();
    return canvas;
}
export function drawObstructions(canvas,c,index,imgs) {
    const {W,H}=outputSize(c);
    canvas.width=W;canvas.height=H;
    const q=canvas.getContext('2d');
    // Active border and later photo slots are layered in the same order as export.
    for(let i=index;i<c.slots.length;i++) {
        const p=slotPixels(c,c.slots[i],W,H);q.save();slotPath(q,p);q.clip();
        if(i>index){
            // Actual later subject pixels aren't known yet. Tint these regions as a warning,
            // including when later AI cutouts may leave some pixels visible.
            q.fillStyle='rgba(255,177,42,.42)';q.fillRect(0,0,p.w,p.h);
            q.strokeStyle='rgba(100,52,0,.40)';q.lineWidth=Math.max(2,W*.0015);
            q.beginPath();const step=Math.max(12,W*.012);
            for(let x=-p.h;x<p.w;x+=step){q.moveTo(x,0);q.lineTo(x+p.h,p.h);}q.stroke();
            // Re-create path, which was replaced by the hatch strokes.
            q.beginPath();q.roundRect(0,0,p.w,p.h,p.r);
        }
        if(c.border>0){q.strokeStyle=c.borderColor;q.lineWidth=W*c.border/50;q.stroke();}
        q.restore();
    }
    drawTopLayers(q,c,imgs,W,H);
    return canvas;
}
export function paintGuide(canvas,mask,g,c,obstructions,blurSupported=true) {
    canvas.width=g.iw;canvas.height=g.ih;
    const q=canvas.getContext('2d');
    const wantsBlur=c.guideMode==='blur'||c.guideMode==='both';
    const wantsDark=c.guideMode==='dark'||c.guideMode==='both';
    const opacity=wantsDark?c.guideDark/100:(wantsBlur&&!blurSupported&&c.guideBlur>0?.35:0);
    if(opacity>0){q.save();q.globalAlpha=opacity;q.drawImage(mask,0,0);q.restore();}
    if(obstructions){
        q.save();collageToCamera(q,g);q.beginPath();q.rect(0,0,g.W,g.H);q.clip();
        // The current path is not part of saved canvas state. Retain the
        // transformed slot path while restoring the collage-coordinate transform.
        q.save();slotPath(q,g.p);q.restore();
        q.clip(); // current path is retained by canvas save/restore
        q.drawImage(obstructions,0,0);q.restore();
    }
    if(c.guideOutline){
        // White outline of the safe intersection (including rotated canvas-edge clipping).
        // Trace mask boundary using a small offset ring via compositing on a separate canvas.
        const edge=canvas.ownerDocument.createElement('canvas');edge.width=g.iw;edge.height=g.ih;
        const e=edge.getContext('2d'),d=Math.max(2,Math.min(g.iw,g.ih)*.004);
        e.fillStyle='#fff';e.fillRect(0,0,g.iw,g.ih);
        e.globalCompositeOperation='destination-out';e.drawImage(mask,0,0);
        // White outline follows rounded corners and the output-canvas clipping.
        e.globalCompositeOperation='destination-in';
        const ring=edge.ownerDocument.createElement('canvas');ring.width=g.iw;ring.height=g.ih;
        const r=ring.getContext('2d');for(const [x,y] of [[d,0],[-d,0],[0,d],[0,-d]])r.drawImage(mask,x,y);
        r.fillStyle='#000';r.fillRect(0,0,g.iw,d);r.fillRect(0,g.ih-d,g.iw,d);r.fillRect(0,0,d,g.ih);r.fillRect(g.iw-d,0,d,g.ih);
        e.drawImage(ring,0,0);q.drawImage(edge,0,0);edge.width=edge.height=ring.width=ring.height=1;
    }
}
export function createFramingGuide($) {
    const canvas=$('framingGuide'), blur=$('framingBlur'), hint=$('framingHint');
    let state=null, ticket=0, index=0, imgs=null, lastKey=null, assetWarning=false;
    const create=()=>canvas.ownerDocument.createElement('canvas');
    const mask=create(), obstruction=create();
    const supportsBlur=()=>globalThis.CSS?.supports?.('backdrop-filter','blur(2px)')&&globalThis.CSS?.supports?.('mask-image','url("x")');
    function clear(){ticket++;state=null;imgs=null;lastKey=null;assetWarning=false;canvas.hidden=blur.hidden=hint.hidden=true;blur.style.maskImage='';blur.style.webkitMaskImage='';canvas.width=canvas.height=1;mask.width=mask.height=1;obstruction.width=obstruction.height=1;}
    function update(i=index){
        try { draw(i); } catch(error) {
            // A preview-only feature must never interrupt a capture session.
            console.warn('Framing guide unavailable',error);canvas.hidden=blur.hidden=true;hint.textContent='Framing guide unavailable; capture can continue.';hint.hidden=false;lastKey=null;
        }
    }
    function draw(i){
        index=i;if(!state)return;
        const {c,v}=state;
        if(!c.guideEnabled||!v.videoWidth||!v.videoHeight){canvas.hidden=blur.hidden=hint.hidden=true;lastKey=null;return;}
        const raw=cropGeometry(v.videoWidth,v.videoHeight,c.captureRatio),g=framingGeometry(c,i,raw.width,raw.height);
        if(!g)return;
        const key=`${i}:${raw.width}:${raw.height}:${Boolean(imgs)}`;
        if(key===lastKey)return;
        buildMask(mask,g);
        const useBlur=Boolean(supportsBlur()),wantsBlur=c.guideMode==='blur'||c.guideMode==='both';
        blur.hidden=!(wantsBlur&&useBlur&&c.guideBlur>0);
        if(!blur.hidden){const url=`url("${mask.toDataURL('image/png')}")`;blur.style.maskImage=url;blur.style.webkitMaskImage=url;blur.style.backdropFilter=`blur(${c.guideBlur}px)`;}
        else{blur.style.maskImage='';blur.style.webkitMaskImage='';}
        const top=c.guideForeground&&imgs?drawObstructions(obstruction,c,i,imgs):null;
        paintGuide(canvas,mask,g,c,top,useBlur);canvas.hidden=false;
        hint.textContent=`Keep faces inside the frame · ${(g.p.w/g.p.h).toFixed(2)}:1${c.guideForeground&&i<c.slots.length-1?' · amber = possible overlap':''}${assetWarning?' · some decorations unavailable':''}${wantsBlur&&!useBlur&&c.guideBlur>0?' · blur unsupported':''}`;
        hint.hidden=false;lastKey=key;
    }
    async function prepare(c,v){
        clear();const token=ticket;state={c,v};index=0;
        if(!c.guideEnabled)return;
        // Show crop immediately, without waiting for foreground assets or fonts.
        update(0);
        if(!c.guideForeground)return;
        const results=await Promise.allSettled([image(c.fgData),image(c.logoData),loadCaptionFont(c)]);
        if(token!==ticket)return;
        imgs=[null,results[0].status==='fulfilled'?results[0].value:null,results[1].status==='fulfilled'?results[1].value:null];
        assetWarning=results.some(r=>r.status==='rejected');update(index);
    }
    return {prepare,update,clear};
}
