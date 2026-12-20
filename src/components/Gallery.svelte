<script>
  import { screen } from '../lib/ui.js';
</script>

<main id="gallery" hidden={$screen !== 'gallery'} class="view">
<div class="row between">
<div>
<div class="tag">Saved sessions</div>
<h1>Photo gallery</h1>
</div>
<button data-home>← Main menu</button>
</div>
<p class="muted">Finished collages from this booth browser. Server links remain valid while the original files are retained.</p>
<div id="galleryItems" class="gallery">
</div>
<p id="galleryEmpty" class="muted">No saved photos yet.</p>
</main>
