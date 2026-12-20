// Branding uses normalized canvas coordinates, shared by editor and PNG export.
export const fonts = [
 ['system','System / Classic','system-ui, sans-serif'],
 ['poppins','Poppins / Modern','"Poppins", Arial, sans-serif'],
 ['montserrat','Montserrat / Geometric','"Montserrat", Arial, sans-serif'],
 ['playfair','Playfair Display / Elegant','"Playfair Display", Georgia, serif'],
 ['fredoka','Fredoka / Candy & playful','"Fredoka", "Comic Sans MS", cursive'],
 ['pacifico','Pacifico / Retro script','"Pacifico", "Brush Script MT", cursive'],
 ['caveat','Caveat / Handwritten','"Caveat", "Comic Sans MS", cursive'],
 ['bebas','Bebas Neue / Tall display','"Bebas Neue", Impact, sans-serif'],
 ['mono','Monospace / Typewriter','"Courier New", monospace']
];
export const fontKeys = fonts.map(f=>f[0]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function captionFont(c,W){const family=(fonts.find(f=>f[0]===c.textFont)||fonts[0])[2];return `${c.textItalic?'italic':'normal'} ${c.textWeight||800} ${W*c.textSize/100}px ${family}`;}
export async function loadCaptionFont(c){if(!globalThis.document?.fonts?.load||!c.caption)return;try{await document.fonts.load(captionFont(c,900),c.caption);}catch{/* CSS fallback is also used by canvas */}}
export function captionBox(ctx,c,W,H){if(!c.caption)return null;ctx.save();ctx.font=captionFont(c,W);ctx.textAlign='center';ctx.textBaseline='middle';const m=ctx.measureText(c.caption),size=W*c.textSize/100;ctx.restore();const w=Math.min(W*.95,Number.isFinite(m?.width)?m.width:size*c.caption.length*.6)+size*.18;return {x:c.textX/100*W-w/2,y:c.textY/100*H-size*.65,w,h:size*1.3};}
export function logoBox(c,im,W,H){if(!im)return null;const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;if(!iw||!ih)return null;const w=Math.min(W*c.logoSize/100,H*iw/ih),h=w*ih/iw;return {x:c.logoX/100*W-w/2,y:c.logoY/100*H-h/2,w,h};}
export function logoSlot(c,im,W,H){const b=logoBox(c,im,W,H);return b&&{x:b.x/W,y:b.y/H,w:b.w/W,h:b.h/H,angle:c.logoAngle};}
export function drawBranding(ctx,c,im,W,H){if(c.caption){ctx.save();ctx.font=captionFont(c,W);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=c.textColor;ctx.lineJoin='round';const x=W*c.textX/100,y=H*c.textY/100;if(c.textOutline>0){ctx.strokeStyle=c.textOutlineColor;ctx.lineWidth=W*c.textOutline/100;ctx.strokeText(c.caption,x,y,W*.95);}if(c.textShadow){ctx.shadowColor='rgba(0,0,0,.65)';ctx.shadowBlur=W*.006;ctx.shadowOffsetY=W*.002;}ctx.fillText(c.caption,x,y,W*.95);ctx.restore();}const b=logoBox(c,im,W,H);if(b){ctx.save();ctx.globalAlpha=c.logoOpacity/100;ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.rotate(c.logoAngle*Math.PI/180);ctx.drawImage(im,-b.w/2,-b.h/2,b.w,b.h);ctx.restore();}}
export function moveBrand(c,kind,dx,dy,W,H){const prefix=kind==='logo'?'logo':'text';return {[prefix+'X']:clamp(c[prefix+'X']+dx/W*100,0,100),[prefix+'Y']:clamp(c[prefix+'Y']+dy/H*100,0,100)};}
export function scaleLogo(c,im,x,y,startX,startY,W,H){const cx=c.logoX/100*W,cy=c.logoY/100*H;const dist=Math.hypot(startX-cx,startY-cy);const b=logoBox(c,im,W,H);if(!b||dist<1)return c.logoSize;return clamp(b.w/W*100*Math.hypot(x-cx,y-cy)/dist,1,100);}
