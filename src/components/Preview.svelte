<script>
  import { screen } from '../lib/ui.js';
</script>

<main id="preview" hidden={$screen !== 'preview'} class="view">
<div class="row between">
<div>
<div class="tag">Your memories</div>
<h1>Lookin’ good!</h1>
</div>
<button data-home>← Main menu</button>
</div>
<div class="preview">
<div class="panel resultPanel"><img id="resultImage" class="resultImage" alt="Your finished collage" />
</div>
<div class="panel qrbox">
<h2>Take your photos with you</h2>
<p class="muted" id="saveState" role="status">Saving your collage…</p><img id="qr" class="qr" alt="Scan to download your collage" hidden /><a id="shareLink" target="_blank" rel="noopener" hidden>Open download link</a>
<p id="qrNote" class="muted"></p>
<div class="row" style="justify-content:center">
<button id="zoomQR" hidden>Enlarge QR</button>
<button id="retry" hidden>Retry server save</button>
<button id="download" class="primary">↓ Download PNG</button>
</div>
<hr class="sep" />
<div class="row" style="justify-content:center">
<button id="again">Take another</button>
<button id="previewGallery">Gallery</button>
</div>
</div>
<section id="previewGesturePanel" class="panel previewGesturePanel" hidden aria-label="Hands-free controls">
<div class="row between"><h2>Hands-free controls</h2><button id="previewGestureToggle">Pause hands-free controls</button></div>
<div class="previewGestureBody">
<div id="previewCameraBox" class="previewCameraBox" hidden><video id="previewVideo" autoplay muted playsinline></video><span>● Camera active · not recording</span></div>
<div class="previewGestureMain">
<div class="previewCommandGrid">
<div><span aria-hidden="true">✌️</span><strong>QR size</strong></div>
<div><span aria-hidden="true">👍</span><strong>Take another</strong></div>
<div><span aria-hidden="true">✋</span><strong>Finish</strong></div>
</div>
<div id="previewGestureFeedback" data-phase="arming" class="previewGestureFeedback">
<div class="row between"><strong id="previewGestureState" role="status">Starting hands-free camera…</strong><span id="previewGesturePercent">0%</span></div>
<progress id="previewGestureProgress" max="100" value="0" aria-label="Gesture hold progress"></progress>
</div>
<p class="muted">Hold a gesture until the bar fills, then lower your hand to confirm. The QR is always available to scan without a gesture.</p>
</div>
</div>
</section>
</div>
</main>
