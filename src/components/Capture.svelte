<script>
  import { screen } from '../lib/ui.js';
</script>

<section id="capture" hidden={$screen !== 'capture'} class="capture" aria-label="Camera capture">
<div id="cameraFrame" class="cameraFrame"><video id="video" autoplay playsinline muted></video>
<canvas id="aiPreview" hidden aria-hidden="true"></canvas>
<div id="framingBlur" class="framingBlur" hidden aria-hidden="true"></div>
<canvas id="framingGuide" class="framingGuide" hidden aria-hidden="true"></canvas></div>
<div class="hud">
<div><strong id="shotLabel">Photo 1 of 4</strong>
<div id="shotProgress" style="font-size:13px">Getting ready</div>
<div id="framingHint" class="framingHint" hidden>Keep faces inside the frame</div>
</div>
<button id="cancel">✕ Cancel</button>
</div>
<div class="center" id="captureCenter">
<div class="number" id="number">
</div>
<h2 id="cameraMessage">Starting camera…</h2>
<div id="gestureFeedback" class="gestureFeedback" hidden data-detected="false">
  <div class="gestureIcon" id="gestureIcon" aria-hidden="true">✌️</div>
  <div class="gestureTime" id="gestureTime" aria-hidden="true">1.5s</div>
  <div class="gestureMeterRow">
    <span id="gestureState" role="status">Waiting for gesture</span>
    <span id="gesturePercent" aria-hidden="true">0%</span>
  </div>
  <progress id="gestureProgress" max="100" value="0" aria-label="Gesture hold progress"></progress>
  <p id="gestureHint" class="gestureHint">Keep your hand visible until the bar fills.</p>
</div>
</div>
<div class="foot" id="captureFoot">
<p class="aiNotice" id="aiStatus" role="status"></p>
<button id="manualStart" hidden>Start countdown now</button>
<button id="skipAI" hidden>Continue without AI</button>
<button id="demo" hidden>Try demo without camera</button>
<label id="importLabel" hidden style="color:white">Or choose photos<input id="importPhotos" type="file" accept="image/*" multiple style="max-width:300px;margin:8px auto" /></label>
</div>
<div class="flash" id="flash" hidden>
</div>
</section>
