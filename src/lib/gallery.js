import { db } from './storage.js';
export function setupGallery(ctx) {
    const { $ } = ctx;
    let current = null, currentURL = null, records = [];
    function display(r, liveConfig=null) { current = r; ctx.previewControls?.stop(); setQRExpanded(false); $('zoomQR').hidden = true; if (currentURL)
        URL.revokeObjectURL(currentURL); currentURL = URL.createObjectURL(r.blob); $('resultImage').src = currentURL; $('qr').hidden = $('shareLink').hidden = $('retry').hidden = true; $('qrNote').textContent = ''; $('saveState').textContent = r.server ? 'Saved to download server.' : 'Saving your collage…'; ctx.show('preview'); if (r.server) {
        showQR(r);
        refreshQR(r);
    } if(liveConfig)ctx.previewControls?.start(liveConfig); }
    function showQR(r) { if (current !== r || ctx.view !== 'preview')
        return; let s = r.server; if (s.publicBaseConfigured === false && location.protocol !== 'file:') {
        s = { ...s, downloadUrl: new URL('/download/' + s.id, location.origin).href, qrUrl: '/qr/' + s.id + '?scheme=' + location.protocol.slice(0, -1) };
    } $('saveState').textContent = 'Saved to download server.'; $('qr').src = s.qrUrl; $('qr').hidden = false; $('zoomQR').hidden = false; $('shareLink').href = s.downloadUrl; $('shareLink').hidden = false; $('retry').hidden = true; let h = new URL(s.downloadUrl).hostname; $('qrNote').textContent = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(h) ? 'This QR uses a local-only address. Open the booth using a phone-reachable HTTPS address, or configure PUBLIC_BASE_URL directly in compose.yaml.' : 'Scan with your phone. The phone must be able to reach this application address.'; }
    async function refreshQR(r) { if (location.protocol === 'file:' || !r.server?.id)
        return; try {
        let response = await fetch('/api/photos/' + r.server.id + '?scheme=' + location.protocol.slice(0, -1), { signal: AbortSignal.timeout(10000) });
        if (!response.ok)
            throw Error('Download unavailable');
        let s = await response.json();
        r.server = { ...r.server, ...s };
        showQR(r);
        try {
            await db('gallery', 'readwrite', store => store.put({ ...r, saving: false }));
        }
        catch { }
    }
    catch {
        if (current === r && ctx.view === 'preview')
            $('qrNote').textContent = 'Could not verify the saved server link. You can still download the local PNG.';
    } }
    async function saveServer(r) { if (r.saving)
        return; r.saving = true; if (current === r)
        $('retry').disabled = true; try {
        if (location.protocol === 'file:')
            throw Error('Standalone browser mode');
        let response = await fetch('/api/photos', { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: r.blob, signal: AbortSignal.timeout(30000) });
        if (!response.ok)
            throw Error('Server returned ' + response.status);
        let s = await response.json();
        if (!s.downloadUrl || !s.qrUrl)
            throw Error('Invalid server response');
        r.server = s;
        showQR(r);
        try {
            await db('gallery', 'readwrite', store => store.put({ ...r, saving: false }));
        }
        catch { }
    }
    catch (e) {
        if (current === r && ctx.view === 'preview') {
            $('saveState').textContent = 'Collage ready; server save unavailable.';
            $('qrNote').textContent = 'QR download needs the running FrameLab web server. You can still download this PNG directly.';
            $('retry').hidden = location.protocol === 'file:';
        }
    }
    finally {
        r.saving = false;
        if (current === r)
            $('retry').disabled = false;
    } }
    function download(r) { let u = URL.createObjectURL(r.blob), a = document.createElement('a'); a.href = u; a.download = 'framelab-' + r.id + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
    let galleryURLs = [];
    function drawGallery() { galleryURLs.forEach(URL.revokeObjectURL); galleryURLs = []; $('galleryEmpty').hidden = records.length > 0; $('galleryItems').replaceChildren(...records.map(r => { let card = document.createElement('div'); card.className = 'panel'; let img = document.createElement('img'), u = URL.createObjectURL(r.blob); galleryURLs.push(u); img.src = u; img.alt = 'Saved collage'; let stamp = document.createElement('p'); stamp.className = 'muted'; stamp.textContent = new Date(r.created).toLocaleString(); let row = document.createElement('div'); row.className = 'row'; let open = document.createElement('button'); open.textContent = 'View'; open.onclick = () => { display(r); if (!r.server) {
        $('saveState').textContent = 'Saved in this browser.';
        $('retry').hidden = location.protocol === 'file:';
    } }; let dl = document.createElement('button'); dl.textContent = 'PNG'; dl.onclick = () => download(r); let del = document.createElement('button'); del.textContent = 'Remove'; del.className = 'danger'; del.onclick = async () => { if (!confirm('Remove from this browser gallery? The server download link will remain available.'))
        return; try {
        await db('gallery', 'readwrite', s => s.delete(r.id));
    }
    catch { } records = records.filter(x => x.id !== r.id); drawGallery(); }; row.append(open, dl, del); card.append(img, stamp, row); return card; })); }
    function setQRExpanded(expanded){$('preview').classList.toggle('qrExpanded',expanded);$('zoomQR').textContent=expanded?'Restore collage view':'Enlarge QR';$('zoomQR').setAttribute('aria-pressed',String(expanded));}
    function toggleQR(){const qr=$('qr');if(qr.hidden||!qr.complete||!qr.naturalWidth)return false;setQRExpanded(!$('preview').classList.contains('qrExpanded'));return true;}
    $('zoomQR').onclick=toggleQR;
    $('qr').onerror = () => { if (ctx.view === 'preview' && current?.server) {
        $('qrNote').textContent = 'QR image could not load. Use the download link.'; $('zoomQR').hidden=true; setQRExpanded(false);
    } };
    $('retry').onclick = () => current && saveServer(current);
    $('download').onclick = () => current && download(current);
    return { toggleQR, add(r,liveConfig=null) { records.unshift(r); display(r,liveConfig); }, isCurrent: r => current === r, saveServer, drawGallery, load(items) { records = items.sort((a, b) => b.created - a.created); }, dispose() { if (currentURL)
            URL.revokeObjectURL(currentURL); galleryURLs.forEach(URL.revokeObjectURL); } };
}
