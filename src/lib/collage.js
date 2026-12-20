import { coverCrop, slotPixels, slotPath } from './framing-geometry.js';
import { captionBox, logoSlot, drawBranding, loadCaptionFont } from './branding.js';
import { handles, slotHandle } from './geometry.js';
export function image(data) { return new Promise((resolve, reject) => { if (!data)
    return resolve(null); let im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(Error('Image could not be loaded')); im.src = data; }); }
export async function layers(c) { return Promise.all([image(c.bgData), image(c.fgData), image(c.logoData), loadCaptionFont(c)]); }
export function fit(ctx, im, x, y, w, h, mode = 'cover') { let iw = im.videoWidth || im.naturalWidth || im.width, ih = im.videoHeight || im.naturalHeight || im.height; if (!iw || !ih)
    return; if (mode === 'stretch')
    ctx.drawImage(im, x, y, w, h);
else if (mode === 'contain') {
    let z = Math.min(w / iw, h / ih);
    ctx.drawImage(im, x + (w - iw * z) / 2, y + (h - ih * z) / 2, iw * z, ih * z);
}
else {
    const {sx,sy,sw,sh} = coverCrop(iw,ih,w,h);
    ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
} }
export function render(canvas, c, photos = [], editing = false, imgs = [null, null], selected = -1, editTarget = 'photo') { let [a, b] = c.ratio.split(':').map(Number), W = editing ? 900 : c.resolution, H = Math.round(W * b / a); if(canvas.width!==W)canvas.width=W; if(canvas.height!==H)canvas.height=H; let ctx = canvas.getContext('2d'); ctx.clearRect(0,0,W,H); ctx.fillStyle = c.bgColor; ctx.fillRect(0, 0, W, H); if (imgs[0])
    fit(ctx, imgs[0], 0, 0, W, H, c.bgFit); c.slots.forEach((s, i) => { const p=slotPixels(c,s,W,H), {w,h}=p; ctx.save(); slotPath(ctx,p); ctx.clip(); if (photos[i]) {
    ctx.filter = c.filter;
    fit(ctx, photos[i], 0, 0, w, h);
    ctx.filter = 'none';
}
else if (editing) {
    ctx.fillStyle = '#d8d0e5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#706481';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.min(w, h) * .17}px system-ui`;
    ctx.fillText(String(i + 1), w / 2, h / 2);
} if (c.border > 0) {
    ctx.strokeStyle = c.borderColor;
    ctx.lineWidth = W * c.border / 50;
    ctx.stroke();
} ctx.restore(); }); drawTopLayers(ctx,c,imgs,W,H);
    if(editing){
        if(editTarget==='photo' && c.slots[selected]) drawSelection(canvas,ctx,c.slots[selected]);
        else if(editTarget==='logo') {const s=logoSlot(c,imgs[2],W,H);if(s)drawSelection(canvas,ctx,s,true);}
        else if(editTarget==='caption'){const b=captionBox(ctx,c,W,H);if(b){ctx.save();ctx.strokeStyle='#6046c7';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.strokeRect(b.x,b.y,b.w,b.h);ctx.restore();}}
    }
}

// Shared by the final PNG and the camera obstruction projection.
export function drawTopLayers(ctx,c,imgs,W,H) {
    if(imgs[1]) {ctx.save();ctx.globalAlpha=c.opacity/100;fit(ctx,imgs[1],0,0,W,H,c.fgFit);ctx.restore();}
    drawBranding(ctx,c,imgs[2],W,H);
}

function drawSelection(canvas,ctx,s,cornersOnly=false){
    const W=canvas.width,H=canvas.height, display=canvas.getBoundingClientRect?.().width||W/2, scale=W/display;
    ctx.save();ctx.translate((s.x+s.w/2)*W,(s.y+s.h/2)*H);ctx.rotate(s.angle*Math.PI/180);
    ctx.strokeStyle='#6046c7';ctx.lineWidth=2*scale;ctx.setLineDash([5*scale,4*scale]);ctx.strokeRect(-s.w*W/2,-s.h*H/2,s.w*W,s.h*H);ctx.restore();
    ctx.save();ctx.fillStyle='#fff';ctx.strokeStyle='#6046c7';ctx.lineWidth=1.5*scale;
    const size=9*scale;
    for(const h of (cornersOnly?['nw','ne','se','sw']:handles)){const [x,y]=slotHandle(s,h,W,H);ctx.fillRect(x-size/2,y-size/2,size,size);ctx.strokeRect(x-size/2,y-size/2,size,size);}
    ctx.restore();
}
export async function readFile(f) { if (!f || !f.type.startsWith('image/') || f.size > 20 * 1024 * 1024)
    throw Error('Choose an image under 20 MB.'); let data = await new Promise((res, rej) => { let r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); let im = await image(data); if (im.naturalWidth * im.naturalHeight > 30e6)
    throw Error('Image dimensions too large.'); return data; }
