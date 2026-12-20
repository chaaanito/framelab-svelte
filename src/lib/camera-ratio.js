export const captureRatios = ['native','16:9','3:2','4:3','1:1','3:4','2:3','9:16'];
export function ratioValue(value,w=1920,h=1080) {
    if(value==='native')return w/h;
    const [a,b]=String(value).split(':').map(Number);
    return a>0&&b>0&&Number.isFinite(a/b)?a/b:w/h;
}
export function cameraConstraints(c) {
    const r=ratioValue(c.captureRatio), width=Math.round(Math.min(1920,1920*r)),height=Math.round(Math.min(1920,1920/r));
    return {width:{ideal:width},height:{ideal:height},...(c.captureRatio==='native'?{}:{aspectRatio:{ideal:r}}),...(c.camera?{deviceId:{exact:c.camera}}:{facingMode:{ideal:'user'}})};
}
export function cropGeometry(w,h,ratio,max=2400) {
    const r=ratioValue(ratio,w,h),sw=Math.min(w,h*r),sh=sw/r,z=Math.min(1,max/Math.max(sw,sh));
    return {sx:(w-sw)/2,sy:(h-sh)/2,sw,sh,width:Math.max(1,Math.round(sw*z)),height:Math.max(1,Math.round(sh*z))};
}
export function drawCapture(canvas,source,ratio,mirror=false,max=2400){
    const g=cropGeometry(source.videoWidth||source.naturalWidth||source.width,source.videoHeight||source.naturalHeight||source.height,ratio,max);
    canvas.width=g.width;canvas.height=g.height;const ctx=canvas.getContext('2d');
    if(mirror){ctx.translate(g.width,0);ctx.scale(-1,1);}
    ctx.drawImage(source,g.sx,g.sy,g.sw,g.sh,0,0,g.width,g.height);return canvas;
}
