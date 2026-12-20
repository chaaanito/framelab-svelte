import { screen, summary } from './ui.js';
import { normalizeConfig, newConfig } from './settings.js';
import { db } from './storage.js';
import { setupConfiguration } from './configuration.js';
import { setupCapture } from './capture.js';
import { setupPreviewControls } from './preview-controls.js';
import { setupGallery } from './gallery.js';
// One lifecycle owner for camera resources and kiosk navigation.
export function mountBooth() {
    const $ = id => document.getElementById(id);
    const ctx = { $, cfg: newConfig(), view: 'menu', summary() { summary.set(ctx.cfg); }, show(id) { if (ctx.view === 'preview' && id !== 'preview') { ctx.previewControls?.stop(); if(id !== 'capture' && document.fullscreenElement) document.exitFullscreen?.().catch(()=>{}); } ctx.view = id; screen.set(id); if (id === 'menu')
            ctx.summary(); if (id === 'gallery')
            ctx.gallery.drawGallery(); window.scrollTo(0, 0); } };
    ctx.gallery = setupGallery(ctx);
    const config = setupConfiguration(ctx), capture = setupCapture(ctx);
    ctx.capture = capture; ctx.previewControls = setupPreviewControls(ctx);
    $('start').onclick = capture.start;
    $('again').onclick = capture.start;
    $('cancel').onclick = capture.cancel;
    $('openConfig').onclick = config.openConfig;
    $('openGallery').onclick = $('previewGallery').onclick = () => ctx.show('gallery');
    document.querySelectorAll('[data-home]').forEach(b => b.onclick = () => ctx.show('menu'));
    const stop = () => { ctx.previewControls.stop(); capture.dispose(); };
    window.addEventListener('pagehide', stop);
    let disposed = false;
    $('start').disabled = $('openConfig').disabled = $('openGallery').disabled = true;
    Promise.allSettled([db('settings', 'readonly', s => s.get('config')), db('gallery', 'readonly', s => s.getAll())]).then(([a, b]) => {
        if (disposed)
            return;
        if (a.status === 'fulfilled')
            ctx.cfg = normalizeConfig(a.value);
        if (b.status === 'fulfilled')
            ctx.gallery.load(b.value);
        ctx.summary();
        $('start').disabled = $('openConfig').disabled = $('openGallery').disabled = false;
    });
    ctx.summary();
    return () => { disposed = true; window.removeEventListener('pagehide', stop); capture.dispose(); ctx.previewControls.dispose(); ctx.gallery.dispose(); };
}
