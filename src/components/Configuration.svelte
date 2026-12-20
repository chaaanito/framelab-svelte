<script>
  import { fonts } from '../lib/branding.js';
  import { screen } from '../lib/ui.js';
  const tabs = [
    {id:'capture', label:'Capture'}, {id:'ai', label:'AI & gestures'},
    {id:'layers', label:'Image layers'}, {id:'style', label:'Photo style'},
    {id:'layout', label:'Collage layout'}
  ];
  let active = $state('capture');
  let styling = $state('caption');
  const styleTabs = [{id:'frame',label:'Photo borders'},{id:'caption',label:'Caption & fonts'},{id:'logo',label:'Company logo'}];
  function tabKeys(e, i) {
    const next = e.key === 'ArrowRight' ? (i+1)%tabs.length : e.key === 'ArrowLeft' ? (i+tabs.length-1)%tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length-1 : -1;
    if(next < 0) return;
    e.preventDefault(); active=tabs[next].id; document.getElementById('tab-'+active)?.focus();
  }
</script>

<main id="config" hidden={$screen !== 'config'} class="view studioSettings">
<div class="row between studioHeading">
<div>
<div class="tag">Studio settings</div>
<h1>Configure your booth</h1>
</div>
<button data-home>← Main menu</button>
</div>
<div class="studioTabs" role="tablist" aria-label="Studio settings">
  {#each tabs as tab, i (tab.id)}
    <button type="button" id={'tab-'+tab.id} role="tab" aria-selected={active === tab.id} aria-controls={'settings-'+tab.id} tabindex={active === tab.id ? 0 : -1} class:current={active === tab.id} onclick={() => active=tab.id} onkeydown={(e) => tabKeys(e,i)}>{tab.label}</button>
  {/each}
</div>
<div class="config studioBody" class:layoutActive={active === 'layout' || active === 'style'}>
<div class="panel studioControls">
<section id="settings-capture" role="tabpanel" aria-labelledby="tab-capture" hidden={active !== 'capture'}>
<h2>Capture settings</h2>
<div class="grid">
<label>Number of photos<select id="count"></select></label>
<label>First countdown (seconds)<input id="first" type="number" min="1" max="60" /></label>
<label>Between photos (seconds)<input id="between" type="number" min="1" max="60" /></label>
<label>Camera aspect ratio<select id="captureRatio"><option value="native">Native camera (auto)</option><option value="16:9">16:9 — Landscape widescreen</option><option value="3:2">3:2 — Landscape photo</option><option value="4:3">4:3 — Landscape standard</option><option value="1:1">1:1 — Square</option><option value="3:4">3:4 — Portrait</option><option value="2:3">2:3 — Portrait photo</option><option value="9:16">9:16 — Portrait widescreen</option></select></label>
<label>Camera<select id="camera"><option value="">Default front camera</option></select></label>
<label>Filter<select id="filter"><option value="none">Natural</option><option value="grayscale(1)">Black & white</option><option value="sepia(.8)">Vintage</option><option value="saturate(1.5)">Vivid</option></select></label>
</div>
<div class="row" style="margin-top:12px">
<label class="check"><input id="mirror" type="checkbox" /> Mirror camera and photos</label>
<label class="check"><input id="fullscreen" type="checkbox" /> Request full screen</label>
</div>
<button id="detect" style="margin-top:12px">Detect cameras</button>
<p class="muted">The camera preview and captured image use this framing. Set the final collage aspect ratio separately in Collage layout.</p>
<div class="framingSettings">
<h3>Smart framing guide</h3>
<label class="check"><input id="guideEnabled" type="checkbox" /> Show the crop guide for each photo</label>
<div class="grid">
<label>Outside-frame appearance<select id="guideMode"><option value="both">Darken and blur</option><option value="dark">Darken</option><option value="blur">Blur</option><option value="outline">Outline only</option></select></label>
<label>Outside darkness (%)<input id="guideDark" type="number" min="0" max="100" /></label>
<label>Blur strength (px)<input id="guideBlur" type="number" min="0" max="40" /></label>
</div>
<label class="check"><input id="guideOutline" type="checkbox" /> Show white frame outline</label>
<label class="check"><input id="guideForeground" type="checkbox" /> Preview foreground, branding and photo borders</label>
<p class="muted">The guide follows each slot's actual crop, including rotation and rounded corners. The guide itself is never saved in photos. Later photo overlaps are marked as possible obstructions.</p>
</div>
</section>
<section id="settings-ai" role="tabpanel" aria-labelledby="tab-ai" hidden={active !== 'ai'}>
<h2>AI camera features</h2>
<div class="aiSettings">
<label class="check"><input id="removeBg" type="checkbox" /> Remove real camera background</label>
<label class="check"><input id="liveAI" type="checkbox" /> Show replacement background in live camera</label>
<div class="grid">
<label>Mask threshold (%)<input id="maskThreshold" type="number" min="20" max="90" /></label>
<label>Edge softness (%)<input id="maskFeather" type="number" min="0" max="70" /></label>
<label>Hands-free start<select id="gesture"><option value="off">Off — automatic timer</option><option value="Open_Palm">Open palm</option><option value="Victory">Peace sign</option><option value="Thumb_Up">Thumbs up</option></select></label>
<label>Hold gesture (seconds)<input id="gestureHold" type="number" min="1" max="5" step=".5" /></label>
<label>Gesture confidence (%)<input id="gestureConfidence" type="number" min="50" max="95" /></label>
</div>
<p class="muted">Capture gesture starts the first countdown only. All remaining photos are automatic. Person cutouts reveal the configured collage background. No camera frames are sent to the AI provider.</p>
<hr class="sep" />
<h3>Hands-free results &amp; QR</h3>
<label class="check"><input id="previewGestures" type="checkbox" /> Enable gestures after a live photo session</label>
<label>Results gesture hold (seconds)<input id="previewGestureHold" type="number" min="1" max="5" step=".5" /></label>
<p class="muted">Peace sign: enlarge or restore QR. Thumbs up: take another. Open palm: finish and return to menu. Hold, then lower your hand to confirm. Uses the gesture confidence above. Camera stays active on results until you leave or pause it; no additional photos are taken.</p>
</div>
</section>
<section id="settings-layers" role="tabpanel" aria-labelledby="tab-layers" hidden={active !== 'layers'}>
<div class="row between"><h2>Background & foreground</h2><button type="button" id="imageGuideToggle" aria-label="Image size guide" aria-expanded="false" aria-controls="imageGuide" class="guideButton">?</button></div>
<div id="imageGuide" class="imageGuide" hidden><strong>Recommended image size: <span id="imageGuideSize"></span></strong><p>Match the collage output ratio and dimensions. Use an opaque PNG or JPEG for the background and a transparent PNG for the foreground. Keep decorative elements clear of faces. The logo is independent of the canvas size.</p></div>
<div class="grid">
<label>Background color<input id="bgColor" type="color" /></label>
<label>Background image<input id="bgFile" type="file" accept="image/*" /></label>
<label>Background fit<select id="bgFit"><option>cover</option><option>contain</option><option>stretch</option></select></label>
<button id="clearBg">Remove background image</button>
<label>Foreground / PNG overlay<input id="fgFile" type="file" accept="image/*" /></label>
<label>Overlay opacity<input id="opacity" type="range" min="0" max="100" /></label>
<label>Overlay fit<select id="fgFit"><option>stretch</option><option>cover</option><option>contain</option></select></label>
<button id="clearFg">Remove overlay</button>
</div>
</section>
<section id="settings-style" role="tabpanel" aria-labelledby="tab-style" hidden={active !== 'style'}>
<h2>Photo styling & branding</h2>
<div class="styleTabs" role="group" aria-label="Photo styling sections">{#each styleTabs as t}<button type="button" class:current={styling===t.id} aria-pressed={styling===t.id} onclick={()=>styling=t.id}>{t.label}</button>{/each}</div>
<div hidden={styling!=='frame'}><div class="grid">
<label>Border color<input id="borderColor" type="color" /></label>
<label>Border (% of width)<input id="border" type="number" min="0" max="5" step=".25" /></label>
<label>Corner radius (%)<input id="round" type="number" min="0" max="15" step=".5" /></label>
</div>
</div><div hidden={styling!=='caption'}><h3>Event caption</h3><div class="grid">
<label>Caption color<input id="textColor" type="color" /></label>
<label style="grid-column:1/-1">Event caption<input id="caption" maxlength="120" /></label>
<label>Text size (%)<input id="textSize" type="number" min="1" max="15" step=".5" /></label>
<label>Font family<select id="textFont">{#each fonts as font}<option value={font[0]} style:font-family={font[2]}>{font[1]}</option>{/each}</select></label>
<label>Font weight<select id="textWeight"><option value="400">Regular</option><option value="700">Bold</option><option value="800">Extra bold</option></select></label>
<label>Text horizontal position (%)<input id="textX" type="number" min="0" max="100" step=".1" /></label>
<label>Text vertical position (%)<input id="textY" type="number" min="0" max="100" step=".1" /></label>
<label>Outline color<input id="textOutlineColor" type="color" /></label>
<label>Outline (% of width)<input id="textOutline" type="number" min="0" max="2" step=".1" /></label>
<label class="check"><input id="textItalic" type="checkbox" /> Italic</label>
<label class="check"><input id="textShadow" type="checkbox" /> Drop shadow</label>
</div>
<div id="fontSample" class="fontSample">Your event caption</div>
<p class="muted">Select Caption in the preview toolbar to drag the text. Some decorative fonts have only one native weight.</p>
</div><div hidden={styling!=='logo'}><h3>Company logo</h3>
<div class="grid">
<label style="grid-column:1/-1">Upload logo (transparent PNG recommended)<input id="logoFile" type="file" accept="image/png,image/jpeg,image/webp" /></label>
<button type="button" id="clearLogo">Remove logo</button><span id="logoStatus" class="muted" role="status">No logo uploaded</span>
<label>Logo width (%)<input id="logoSize" type="number" min="1" max="100" step=".1" /></label>
<label>Opacity (%)<input id="logoOpacity" type="range" min="0" max="100" /></label>
<label>Center X (%)<input id="logoX" type="number" min="0" max="100" step=".1" /></label>
<label>Center Y (%)<input id="logoY" type="number" min="0" max="100" step=".1" /></label>
<label>Rotation (°)<input id="logoAngle" type="number" min="-180" max="180" /></label>
</div><p class="muted">Logo stays proportional. Drag it in Logo mode or pull a corner to scale around its center. Branding is drawn above the foreground.</p></div>
</section>
<section id="settings-layout" role="tabpanel" aria-labelledby="tab-layout" hidden={active !== 'layout'}>
<h2>Collage layout</h2>
<div class="grid">
<label>Template<select id="layout"><option value="grid">Grid</option><option value="strip">Vertical strip</option><option value="horizontal">Horizontal strip</option><option value="custom">Custom</option></select></label>
<label>Collage aspect ratio<select id="ratio"><option value="4:5">4:5 — Portrait</option><option value="1:1">1:1 — Square</option><option value="2:3">2:3 — Portrait photo</option><option value="3:2">3:2 — Landscape photo</option><option value="16:9">16:9 — Landscape widescreen</option><option value="4:3">4:3 — Landscape standard</option><option value="5:4">5:4 — Landscape print</option><option value="9:16">9:16 — Portrait widescreen</option></select></label>
<label>Output width<select id="resolution"><option value="1200">1200 px</option><option value="1800">1800 px</option><option value="2400">2400 px</option></select></label>
</div>
<h3>Selected photo slot</h3>
<div id="slots" class="row slots">
</div>
<div class="grid grid3" style="margin-top:12px">
<label>X %<input id="x" type="number" min="0" max="95" /></label>
<label>Y %<input id="y" type="number" min="0" max="95" /></label>
<label>Width %<input id="w" type="number" min="5" max="100" /></label>
<label>Height %<input id="h" type="number" min="5" max="100" /></label>
<label>Rotation °<input id="angle" type="number" min="-180" max="180" /></label>
</div>
<p class="muted">Slots may overlap; later photos appear above earlier photos. Resizing or moving a slot switches the template to Custom.</p>
</section>
</div>
<div class="panel studioPreview">
<div class="row between"><h2>Layout preview</h2><span class="pill">Live editor</span></div>
<div class="brandingToolbar"><label for="editTarget">Edit layer</label><select id="editTarget"><option value="photo">Photo slots</option><option value="caption">Caption</option><option value="logo">Company logo</option></select></div>
<div class="canvasbox"><canvas id="design" aria-label="Collage layout editor"></canvas></div>
<p class="muted">Select an edit layer, then drag it in the preview. Photo edges and logo corners resize; caption size is in Photo style.</p>
</div>
</div>
<footer class="studioActions">
<p id="configStatus" class="notice" role="status"></p>
<div class="row"><button id="resetConfig">Reset defaults</button><button class="primary" id="saveConfig">Save configuration</button></div>
</footer>
</main>
