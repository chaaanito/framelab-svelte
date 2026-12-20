import { clamp } from './settings.js';

export const handles = ['nw','n','ne','e','se','s','sw','w'];
const directions = h => [h.includes('w') ? -1 : h.includes('e') ? 1 : 0, h.includes('n') ? -1 : h.includes('s') ? 1 : 0];
const rotate = (x,y,a) => [x*Math.cos(a)-y*Math.sin(a), x*Math.sin(a)+y*Math.cos(a)];
const radians = s => s.angle*Math.PI/180;
export function slotHandle(s,h,W,H) {
    const [dx,dy] = directions(h), [x,y] = rotate(dx*s.w*W/2,dy*s.h*H/2,radians(s));
    return [(s.x+s.w/2)*W+x,(s.y+s.h/2)*H+y];
}
export function localPoint(s,x,y,W,H) {
    return rotate(x-(s.x+s.w/2)*W,y-(s.y+s.h/2)*H,-radians(s));
}
export function hitSlot(s,x,y,W,H,tolerance=0) {
    const [u,v]=localPoint(s,x,y,W,H);
    return Math.abs(u)<=s.w*W/2+tolerance && Math.abs(v)<=s.h*H/2+tolerance;
}
export function hitHandle(s,x,y,W,H,tolerance) {
    // Corners win over edges. Entire borders are draggable, not just the handles.
    const [u,v]=localPoint(s,x,y,W,H), hw=s.w*W/2,hh=s.h*H/2;
    const tx=Math.min(tolerance,hw*.7),ty=Math.min(tolerance,hh*.7);
    if(Math.abs(u)>hw+tx||Math.abs(v)>hh+ty)return null;
    const h=Math.abs(Math.abs(u)-hw)<=tx?(u<0?'w':'e'):'';
    const k=Math.abs(Math.abs(v)-hh)<=ty?(v<0?'n':'s'):'';
    return k+h||null;
}
export function resizeSlot(s,h,dx,dy,W,H) {
    const [hx,hy]=directions(h), [u,v]=rotate(dx,dy,-radians(s));
    const w0=s.w*W,h0=s.h*H;
    const w1=hx?clamp(w0+hx*u,.05*W,W):w0;
    const h1=hy?clamp(h0+hy*v,.05*H,H):h0;
    const at=t=>{
        const w=w0+(w1-w0)*t, h=h0+(h1-h0)*t;
        const [cx,cy]=rotate(hx*(w-w0)/2,hy*(h-h0)/2,radians(s));
        return {...s,x:s.x+s.w/2+cx/W-w/(2*W),y:s.y+s.h/2+cy/H-h/(2*H),w:w/W,h:h/H};
    };
    // Keep the same normalized bounds used by the saved configuration. A rotated
    // slot can still visually clip at the canvas edge, as in earlier versions.
    const valid=q=>q.x>=-1e-9&&q.y>=-1e-9&&q.x+q.w<=1+1e-9&&q.y+q.h<=1+1e-9;
    let t=1;
    if(!valid(at(t))){let lo=0,hi=1;for(let i=0;i<40;i++){let m=(lo+hi)/2;if(valid(at(m)))lo=m;else hi=m;}t=lo;}
    const q=at(t);q.x=clamp(q.x,0,1-q.w);q.y=clamp(q.y,0,1-q.h);return q;
}
export function handleCursor(s,h) {
    const [hx,hy]=directions(h), deg=(Math.atan2(hy,hx)*180/Math.PI+s.angle+360)%180;
    return ['ew-resize','nwse-resize','ns-resize','nesw-resize'][Math.round(deg/45)%4];
}
