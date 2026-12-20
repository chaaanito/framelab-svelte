import { fontKeys } from './branding.js';
import { captureRatios } from './camera-ratio.js';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const defaults = () => ({ count: 4, layout: 'grid', first: 5, between: 3, ratio: '4:5', captureRatio: 'native', guideEnabled: true, guideMode: 'both', guideDark: 55, guideBlur: 8, guideOutline: true, guideForeground: true, resolution: 1800, camera: '', filter: 'none', mirror: true, fullscreen: true, removeBg: false, liveAI: true, maskThreshold: 50, maskFeather: 25, gesture: 'off', previewGestures: true, previewGestureHold: 2, gestureHold: 1.5, gestureConfidence: 75, bgColor: '#f6e8d8', bgData: null, bgFit: 'cover', fgData: null, fgFit: 'stretch', opacity: 100, borderColor: '#ffffff', border: .5, round: 1.5, caption: 'GOOD TIMES', textColor: '#483748', textSize: 4, textY: 92, textX: 50, textFont: 'system', textWeight: 800, textItalic: false, textOutline: 0, textOutlineColor: '#ffffff', textShadow: false, logoData: null, logoX: 50, logoY: 12, logoSize: 18, logoAngle: 0, logoOpacity: 100, slots: [] });
export function makeSlots(n, layout) { let cols = layout === 'strip' ? 1 : layout === 'horizontal' ? n : Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), p = .055, g = .02, w = (1 - 2 * p - (cols - 1) * g) / cols, h = (.85 - p - (rows - 1) * g) / rows; return Array.from({ length: n }, (_, i) => ({ x: p + (i % cols) * (w + g), y: p + Math.floor(i / cols) * (h + g), w, h, angle: 0 })); }
export const copy = x => JSON.parse(JSON.stringify(x));
export function newConfig() { let c = defaults(); c.slots = makeSlots(c.count, c.layout); return c; }

// Normalize persisted settings before any screen or capture code consumes them.
// Missing records (including a new IndexedDB) must keep a populated layout.
export function normalizeConfig(saved) {
    const c = newConfig();
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return c;
    const ranges = {guideDark:[0,100], guideBlur:[0,40], count:[1,12], first:[1,60], between:[1,60], maskThreshold:[20,90], maskFeather:[0,70], previewGestureHold:[1,5], gestureHold:[1,5], gestureConfidence:[50,95], opacity:[0,100], border:[0,5], round:[0,15], textSize:[1,15], textY:[0,100], textX:[0,100], textOutline:[0,2], logoX:[0,100], logoY:[0,100], logoSize:[1,100], logoAngle:[-180,180], logoOpacity:[0,100]};
    const enums = {guideMode:['dark','blur','both','outline'], textFont:fontKeys,textWeight:[400,700,800],layout:['grid','strip','horizontal','custom'], ratio:['4:5','1:1','2:3','3:2','9:16','16:9','4:3','5:4'], captureRatio:captureRatios, resolution:[1200,1800,2400], filter:['none','grayscale(1)','sepia(.8)','saturate(1.5)'], gesture:['off','Open_Palm','Victory','Thumb_Up'], bgFit:['cover','contain','stretch'], fgFit:['cover','contain','stretch']};
    for (const k of Object.keys(c)) {
        if (k === 'slots') continue;
        const v = saved[k];
        if (Object.hasOwn(enums,k)) { if (enums[k].includes(v)) c[k] = v; }
        else if (Object.hasOwn(ranges,k)) {
            if (typeof v === 'number' && Number.isFinite(v)) {
                c[k] = clamp(v, ...ranges[k]);
                if (['count','first','between'].includes(k)) c[k] = Math.round(c[k]);
            }
        } else if (k === 'bgData' || k === 'fgData' || k === 'logoData') {
            if (typeof v === 'string' && v.startsWith('data:image/')) c[k] = v;
        } else if (['bgColor','borderColor','textColor','textOutlineColor'].includes(k)) {
            if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) c[k] = v;
        } else if (typeof v === typeof c[k]) c[k] = k === 'caption' ? v.slice(0,120) : v;
    }
    const preset = makeSlots(c.count, c.layout === 'custom' ? 'grid' : c.layout);
    // Preserve valid custom slots, replacing only missing or invalid geometry.
    c.slots = preset.map((fallback,i) => {
        const s = Array.isArray(saved.slots) ? saved.slots[i] : null;
        if (!s || !['x','y','w','h'].every(k => typeof s[k] === 'number' && Number.isFinite(s[k])) || s.w <= 0 || s.h <= 0) return fallback;
        const x = clamp(s.x,0,.95), y = clamp(s.y,0,.95);
        return {x,y,w:clamp(s.w,.05,Math.max(.05,1-x)),h:clamp(s.h,.05,Math.max(.05,1-y)),angle:typeof s.angle === 'number' && Number.isFinite(s.angle) ? clamp(s.angle,-180,180) : 0};
    });
    return c;
}
