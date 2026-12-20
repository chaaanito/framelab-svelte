// Shared source crop and collage geometry. All dimensions here are pixels.
export function coverCrop(iw, ih, w, h) {
    const z = Math.max(w / iw, h / ih), sw = w / z, sh = h / z;
    return {sx:(iw-sw)/2, sy:(ih-sh)/2, sw, sh};
}
export function outputSize(c) {
    const [a,b] = c.ratio.split(':').map(Number), W = c.resolution;
    return {W,H:Math.round(W*b/a)};
}
export function slotPixels(c,s,W,H) {
    const w=s.w*W,h=s.h*H,x=s.x*W,y=s.y*H;
    return {x,y,w,h,cx:x+w/2,cy:y+h/2,angle:s.angle*Math.PI/180,r:Math.min(w/2,h/2,W*c.round/100)};
}
export function framingGeometry(c,index,iw,ih) {
    const s=c.slots[index];
    if(!s || !(iw>0&&ih>0))return null;
    const {W,H}=outputSize(c), p=slotPixels(c,s,W,H), crop=coverCrop(iw,ih,p.w,p.h);
    return {W,H,p,crop,iw,ih,scaleX:crop.sw/p.w,scaleY:crop.sh/p.h};
}
// Transform collage coordinates into the upright, already-mirrored capture pixels.
// Rotation is undone here, not applied to the live camera itself.
export function collageToCamera(ctx,g) {
    const {p,crop,scaleX,scaleY}=g;
    ctx.translate(crop.sx+crop.sw/2,crop.sy+crop.sh/2);
    ctx.scale(scaleX,scaleY);ctx.rotate(-p.angle);ctx.translate(-p.cx,-p.cy);
}
export function slotPath(ctx,p) {
    ctx.translate(p.cx,p.cy);ctx.rotate(p.angle);ctx.translate(-p.w/2,-p.h/2);
    ctx.beginPath();ctx.roundRect(0,0,p.w,p.h,p.r);
}
